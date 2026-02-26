import { N, L, DX, DX3, COULOMB_SOFTCORE } from "@/lib/constants";
import type { OrbitalState } from "@/lib/analyticalWavefunctions";
import { buildAnalyticalBuffer } from "./AnalyticalInit";

// Shader source strings (webpack asset/source)
import fft1dSrc   from "./wgsl/fft1d.wgsl";
import potSrc     from "./wgsl/potentialHalf.wgsl";
import kinSrc     from "./wgsl/kineticFull.wgsl";
import obsSrc     from "./wgsl/observables.wgsl";

export interface LaserParams {
  enabled:      boolean;
  omega:        number;
  amplitude:    number;
  polarization: 0 | 1; // 0=linear, 1=circular
}

export interface Observables {
  dipoleZ: number;
  norm:    number;
  energy:  number; // ⟨E⟩ ≈ ⟨V⟩/2 via virial theorem (valid for near-stationary states)
}

/**
 * Self-contained TDSE simulation engine.
 * Uses raw WebGPU device/textures for full pipeline control.
 * Exposes:
 *   - init(device): async setup
 *   - reset(state): reinitialize ψ from analytical formula
 *   - step(dt, t, laser, nSteps): advance simulation nSteps × dt
 *   - readObservables(): async 256-byte readback → {dipoleZ, norm}
 *   - get currentTexture(): the GPUTexture currently holding ψ for rendering
 */
export class TDSEStep {
  private device!:       GPUDevice;
  private texA!:         GPUTexture;
  private texB!:         GPUTexture;
  private pingIdx =      0; // 0→texA is read, 1→texB is read

  // Pipelines
  private pipPot!:       GPUComputePipeline;
  private pipKin!:       GPUComputePipeline;
  private pipFFT!:       GPUComputePipeline; // reused for all 6 FFT passes
  private pipObs!:       GPUComputePipeline;

  // Uniform buffers
  private ubPot!:        GPUBuffer;
  private ubKin!:        GPUBuffer;
  private ubFFT!:        GPUBuffer[]; // 6 entries [fwdX,fwdY,fwdZ,invZ,invY,invX]
  private ubObs!:        GPUBuffer;

  // Observable buffers
  private obsZdip!:      GPUBuffer; // storage: 64 floats
  private obsNorm!:      GPUBuffer; // storage: 64 floats
  private obsEpot!:      GPUBuffer; // storage: 64 floats  ← ⟨V⟩ slices
  private obsStagingA!:  GPUBuffer; // mappable: zdip copy
  private obsStagingB!:  GPUBuffer; // mappable: norm copy
  private obsStagingC!:  GPUBuffer; // mappable: epot copy

  // Sampler for rendering (nearest-filter, clamp)
  private sampler!:      GPUSampler;

  private ready = false;
  /** Guard: true while staging buffers are mapped (prevents concurrent readbacks) */
  private _obsBusy = false;

  // ── Initialization ─────────────────────────────────────────────────────────
  async init(device: GPUDevice): Promise<void> {
    this.device = device;
    this.createTextures();
    await this.createPipelines();
    this.createUniformBuffers();
    this.createObservableBuffers();
    this.sampler = device.createSampler({
      minFilter: "nearest", magFilter: "nearest",
      addressModeU: "clamp-to-edge",
      addressModeV: "clamp-to-edge",
      addressModeW: "clamp-to-edge",
    });
    this.ready = true;
  }

  private createTextures(): void {
    const desc: GPUTextureDescriptor = {
      size: { width: N, height: N, depthOrArrayLayers: N },
      dimension: "3d",
      format: "rg32float",
      usage:
        GPUTextureUsage.STORAGE_BINDING |
        GPUTextureUsage.TEXTURE_BINDING |
        GPUTextureUsage.COPY_DST |
        GPUTextureUsage.COPY_SRC,
    };
    this.texA = this.device.createTexture(desc);
    this.texB = this.device.createTexture(desc);
  }

  private async createPipelines(): Promise<void> {
    const d = this.device;
    const make = (src: string) =>
      d.createComputePipeline({
        layout: "auto",
        compute: { module: d.createShaderModule({ code: src }), entryPoint: "main" },
      });

    [this.pipPot, this.pipKin, this.pipFFT, this.pipObs] =
      await Promise.all([make(potSrc), make(kinSrc), make(fft1dSrc), make(obsSrc)]);
  }

  private createUniformBuffers(): void {
    const d = this.device;
    // Potential: dt(f32), time(f32), omega(f32), amplitude(f32),
    //            polarization(u32), L(f32), dx(f32), softcore(f32), N(u32), pad×3 = 48b
    this.ubPot = d.createBuffer({ size: 48, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });

    // Kinetic: dt(f32), L(f32), N(u32), pad = 16b
    this.ubKin = d.createBuffer({ size: 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });

    // FFT × 6: axis(u32), inverse(u32), N(u32), pad = 16b each
    // Order: fwdX(0), fwdY(1), fwdZ(2), invZ(3), invY(4), invX(5)
    const fftAxes    = [0, 1, 2, 2, 1, 0]; // axis index
    const fftInverse = [0, 0, 0, 1, 1, 1]; // 0=forward, 1=inverse
    this.ubFFT = fftAxes.map((axis, i) => {
      const buf = d.createBuffer({ size: 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
      d.queue.writeBuffer(buf, 0, new Uint32Array([axis, fftInverse[i], N, 0]));
      return buf;
    });

    // Observables: halfL(f32), dx(f32), softcore(f32), N(u32) = 16b
    this.ubObs = d.createBuffer({ size: 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    const obsData = new ArrayBuffer(16);
    new Float32Array(obsData, 0, 3).set([L / 2, DX, COULOMB_SOFTCORE]);
    new Uint32Array(obsData, 12, 1).set([N]);
    d.queue.writeBuffer(this.ubObs, 0, obsData);
  }

  private createObservableBuffers(): void {
    const d = this.device;
    const size = N * 4;
    this.obsZdip     = d.createBuffer({ size, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC });
    this.obsNorm     = d.createBuffer({ size, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC });
    this.obsEpot     = d.createBuffer({ size, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC });
    this.obsStagingA = d.createBuffer({ size, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST });
    this.obsStagingB = d.createBuffer({ size, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST });
    this.obsStagingC = d.createBuffer({ size, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST });
  }

  // ── Texture accessors ──────────────────────────────────────────────────────
  private get readTex():  GPUTexture { return this.pingIdx === 0 ? this.texA : this.texB; }
  private get writeTex(): GPUTexture { return this.pingIdx === 0 ? this.texB : this.texA; }
  private swap(): void { this.pingIdx ^= 1; }

  /** The texture currently holding ψ — bind this to the raymarching shader */
  get currentTexture(): GPUTexture { return this.readTex; }
  get currentTextureView(): GPUTextureView {
    return this.readTex.createView({ dimension: "3d" });
  }

  // ── Reset to analytical state ──────────────────────────────────────────────
  reset(state: OrbitalState): void {
    if (!this.ready) return;
    const data = buildAnalyticalBuffer(state);
    const d = this.device;

    // Write to texA, set pingIdx=0 so texA is "read"
    d.queue.writeTexture(
      { texture: this.texA },
      data.buffer,
      { bytesPerRow: N * 8, rowsPerImage: N }, // 2 × f32 = 8 bytes per voxel
      { width: N, height: N, depthOrArrayLayers: N }
    );
    // Zero out texB
    const zeros = new Float32Array(N * N * N * 2);
    d.queue.writeTexture(
      { texture: this.texB },
      zeros.buffer,
      { bytesPerRow: N * 8, rowsPerImage: N },
      { width: N, height: N, depthOrArrayLayers: N }
    );
    this.pingIdx = 0;
  }

  // ── Single split-operator step ─────────────────────────────────────────────
  step(dt: number, time: number, laser: LaserParams): void {
    if (!this.ready) return;
    const d = this.device;
    const enc = d.createCommandEncoder();
    const pass = enc.beginComputePass();

    // Update potential uniform
    this.writePotUniforms(dt, time, laser);
    this.writeKinUniforms(dt);

    // Dispatch sequence: V/2 → FFT(X,Y,Z) → K → IFFT(Z,Y,X) → V/2
    this.dispatchPot(pass);
    for (let i = 0; i < 3; i++) this.dispatchFFT(pass, i);
    this.dispatchKin(pass);
    for (let i = 3; i < 6; i++) this.dispatchFFT(pass, i);
    this.dispatchPot(pass);

    pass.end();
    d.queue.submit([enc.finish()]);
  }

  // ── Potential half-step dispatch ───────────────────────────────────────────
  private dispatchPot(pass: GPUComputePassEncoder): void {
    const bg = this.device.createBindGroup({
      layout: this.pipPot.getBindGroupLayout(0),
      entries: [
        { binding: 0, resource: { buffer: this.ubPot } },
        { binding: 1, resource: this.readTex.createView({ dimension: "3d" }) },
        { binding: 2, resource: this.writeTex.createView({ dimension: "3d" }) },
      ],
    });
    pass.setPipeline(this.pipPot);
    pass.setBindGroup(0, bg);
    pass.dispatchWorkgroups(N / 8, N / 8, N / 8);
    // Swap so next step reads from what we just wrote
    this.swap();
  }

  // ── FFT dispatch (axis i: 0=fwdX,1=fwdY,2=fwdZ,3=invZ,4=invY,5=invX) ─────
  private dispatchFFT(pass: GPUComputePassEncoder, i: number): void {
    // For axis 0 (X): dispatch (1, N, N) workgroups — each WG handles one YZ pair
    // For axis 1 (Y): dispatch (N, 1, N)
    // For axis 2 (Z): dispatch (N, N, 1)
    const axis = this.ubFFT[i]; // already has axis/inverse baked in
    const axisIdx = [0, 1, 2, 2, 1, 0][i];

    const bg = this.device.createBindGroup({
      layout: this.pipFFT.getBindGroupLayout(0),
      entries: [
        { binding: 0, resource: { buffer: axis } },
        { binding: 1, resource: this.readTex.createView({ dimension: "3d" }) },
        { binding: 2, resource: this.writeTex.createView({ dimension: "3d" }) },
      ],
    });
    pass.setPipeline(this.pipFFT);
    pass.setBindGroup(0, bg);

    // Workgroup dispatch: 64 threads per WG, one WG per row
    // Axis 0 (X): N×N rows in YZ → dispatch (1, N, N) — each WG covers X-row
    // Axis 1 (Y): N×N rows in XZ → dispatch (N, 1, N)
    // Axis 2 (Z): N×N rows in XY → dispatch (N, N, 1)
    const wx = axisIdx === 0 ? 1 : N;
    const wy = axisIdx === 1 ? 1 : N;
    const wz = axisIdx === 2 ? 1 : N;
    pass.dispatchWorkgroups(wx, wy, wz);
    this.swap();
  }

  // ── Kinetic full-step dispatch ─────────────────────────────────────────────
  private dispatchKin(pass: GPUComputePassEncoder): void {
    const bg = this.device.createBindGroup({
      layout: this.pipKin.getBindGroupLayout(0),
      entries: [
        { binding: 0, resource: { buffer: this.ubKin } },
        { binding: 1, resource: this.readTex.createView({ dimension: "3d" }) },
        { binding: 2, resource: this.writeTex.createView({ dimension: "3d" }) },
      ],
    });
    pass.setPipeline(this.pipKin);
    pass.setBindGroup(0, bg);
    pass.dispatchWorkgroups(N / 8, N / 8, N / 8);
    this.swap();
  }

  // ── Write uniform helpers ──────────────────────────────────────────────────
  private writePotUniforms(dt: number, time: number, laser: LaserParams): void {
    const data = new ArrayBuffer(48);
    const f = new Float32Array(data);
    const u = new Uint32Array(data);
    f[0] = dt;
    f[1] = time;
    f[2] = laser.omega;
    f[3] = laser.enabled ? laser.amplitude : 0.0;
    u[4] = laser.polarization;
    f[5] = L / 2;
    f[6] = DX;
    f[7] = COULOMB_SOFTCORE;
    u[8] = N;
    this.device.queue.writeBuffer(this.ubPot, 0, data);
  }

  private writeKinUniforms(dt: number): void {
    const data = new ArrayBuffer(16);
    const f = new Float32Array(data);
    const u = new Uint32Array(data);
    f[0] = dt; f[1] = L;
    u[2] = N;
    this.device.queue.writeBuffer(this.ubKin, 0, data);
  }

  // ── Observable readback (async, non-blocking) ──────────────────────────────
  async readObservables(): Promise<Observables> {
    if (!this.ready) return { dipoleZ: 0, norm: 1, energy: -0.5 };
    // Prevent concurrent readbacks — if staging buffers are still mapped from
    // the previous call, return cached defaults rather than racing.
    if (this._obsBusy) return { dipoleZ: 0, norm: 1, energy: -0.5 };
    this._obsBusy = true;

    const d = this.device;
    const enc = d.createCommandEncoder();
    const pass = enc.beginComputePass();

    // Run observables shader
    const bg = d.createBindGroup({
      layout: this.pipObs.getBindGroupLayout(0),
      entries: [
        { binding: 0, resource: { buffer: this.ubObs } },
        { binding: 1, resource: this.readTex.createView({ dimension: "3d" }) },
        { binding: 2, resource: { buffer: this.obsZdip } },
        { binding: 3, resource: { buffer: this.obsNorm } },
        { binding: 4, resource: { buffer: this.obsEpot } },
      ],
    });
    pass.setPipeline(this.pipObs);
    pass.setBindGroup(0, bg);
    pass.dispatchWorkgroups(N, 1, 1);
    pass.end();

    // Copy to staging
    const size = N * 4;
    enc.copyBufferToBuffer(this.obsZdip, 0, this.obsStagingA, 0, size);
    enc.copyBufferToBuffer(this.obsNorm, 0, this.obsStagingB, 0, size);
    enc.copyBufferToBuffer(this.obsEpot, 0, this.obsStagingC, 0, size);
    d.queue.submit([enc.finish()]);

    // Map and read
    await this.obsStagingA.mapAsync(GPUMapMode.READ);
    await this.obsStagingB.mapAsync(GPUMapMode.READ);
    await this.obsStagingC.mapAsync(GPUMapMode.READ);

    const zdipArr = new Float32Array(this.obsStagingA.getMappedRange());
    const normArr = new Float32Array(this.obsStagingB.getMappedRange());
    const epotArr = new Float32Array(this.obsStagingC.getMappedRange());

    let sumZ = 0, sumN = 0, sumV = 0;
    for (let i = 0; i < N; i++) { sumZ += zdipArr[i]; sumN += normArr[i]; sumV += epotArr[i]; }

    this.obsStagingA.unmap();
    this.obsStagingB.unmap();
    this.obsStagingC.unmap();
    this._obsBusy = false;

    const dipoleZ = sumN > 1e-30 ? sumZ / sumN : 0;

    // ⟨V⟩ = Σ V_j · |ψ_j|² · dx³   (volume element)
    // Virial theorem for hydrogen: ⟨T⟩ = -⟨E⟩, ⟨V⟩ = 2⟨E⟩ → ⟨E⟩ = ⟨V⟩/2
    // This is exact at the analytical eigenstates and a good approximation
    // during slow laser-driven dynamics (adiabatic regime).
    const meanV = (sumN > 1e-30 ? sumV / sumN : -1.0) * DX3;
    const energy = meanV * 0.5;

    return { dipoleZ, norm: sumN, energy };
  }

  isReady(): boolean { return this.ready; }

  dispose(): void {
    this.texA?.destroy();
    this.texB?.destroy();
    this.ubPot?.destroy();
    this.ubKin?.destroy();
    this.ubFFT?.forEach(b => b.destroy());
    this.ubObs?.destroy();
    this.obsZdip?.destroy();
    this.obsNorm?.destroy();
    this.obsEpot?.destroy();
    this.obsStagingA?.destroy();
    this.obsStagingB?.destroy();
    this.obsStagingC?.destroy();
  }
}
