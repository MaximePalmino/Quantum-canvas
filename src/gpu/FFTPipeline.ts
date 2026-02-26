import { N, L, DX, COULOMB_SOFTCORE, DT } from "@/lib/constants";
import type { WavefunctionBuffer } from "./WavefunctionBuffer";

// WGSL shader sources (imported as strings via webpack asset/source)
import fft1dSrc      from "./wgsl/fft1d.wgsl";
import potHalfSrc    from "./wgsl/potentialHalf.wgsl";
import kineticSrc    from "./wgsl/kineticFull.wgsl";
import observSrc     from "./wgsl/observables.wgsl";

export interface SimUniforms {
  dt:          number;
  time:        number;
  omega:       number;
  amplitude:   number;
  polarization: number; // 0=linear, 1=circular
  laserEnabled: boolean;
}

/**
 * Manages all WebGPU compute pipelines for the TDSE simulation.
 * Uses native WebGPU device (NOT Three.js abstraction) for maximum
 * control over the FFT pipeline layout.
 */
export class TDSEPipeline {
  private device!: GPUDevice;
  private buf!:    WavefunctionBuffer;

  // Pipelines
  private potPipeline!:     GPUComputePipeline;
  private kineticPipeline!: GPUComputePipeline;
  private fftXPipeline!:    GPUComputePipeline;
  private fftYPipeline!:    GPUComputePipeline;
  private fftZPipeline!:    GPUComputePipeline;
  private ifftXPipeline!:   GPUComputePipeline;
  private ifftYPipeline!:   GPUComputePipeline;
  private ifftZPipeline!:   GPUComputePipeline;
  private obsPipeline!:     GPUComputePipeline;

  // Uniform buffers
  private potUniformBuf!:     GPUBuffer;
  private kineticUniformBuf!: GPUBuffer;
  private fftUniformBufs!:    GPUBuffer[]; // [fwdX, fwdY, fwdZ, invZ, invY, invX]
  private obsUniformBuf!:     GPUBuffer;

  // Observable output buffers
  private obsZdipBuf!:    GPUBuffer;
  private obsNormBuf!:    GPUBuffer;
  private obsReadbackBuf!: GPUBuffer;

  private initialized = false;

  async init(device: GPUDevice, buf: WavefunctionBuffer): Promise<void> {
    this.device = device;
    this.buf    = buf;

    await this.createPipelines();
    this.createUniformBuffers();
    this.createObservableBuffers();
    this.initialized = true;
  }

  // ── Pipeline creation ──────────────────────────────────────────────────────
  private async createPipelines(): Promise<void> {
    const device = this.device;

    const makePipeline = (src: string, entryPoint = "main") =>
      device.createComputePipeline({
        layout: "auto",
        compute: {
          module: device.createShaderModule({ code: src }),
          entryPoint,
        },
      });

    [
      this.potPipeline,
      this.kineticPipeline,
      this.fftXPipeline,
      this.fftYPipeline,
      this.fftZPipeline,
      this.ifftXPipeline,
      this.ifftYPipeline,
      this.ifftZPipeline,
      this.obsPipeline,
    ] = await Promise.all([
      makePipeline(potHalfSrc),
      makePipeline(kineticSrc),
      makePipeline(fft1dSrc),   // fwd X
      makePipeline(fft1dSrc),   // fwd Y
      makePipeline(fft1dSrc),   // fwd Z
      makePipeline(fft1dSrc),   // inv Z
      makePipeline(fft1dSrc),   // inv Y
      makePipeline(fft1dSrc),   // inv X
      makePipeline(observSrc),
    ]);
  }

  private createUniformBuffers(): void {
    const d = this.device;
    // Potential uniform: dt, time, omega, amplitude, polarization, L, dx, softcore, N → 9 fields → 48 bytes (align to 16)
    this.potUniformBuf = d.createBuffer({
      size: 48,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });

    // Kinetic uniform: dt, L, N → 12 bytes → pad to 16
    this.kineticUniformBuf = d.createBuffer({
      size: 16,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });

    // 6 FFT uniform buffers: axis(u32), inverse(u32), N(u32), pad(u32) → 16 bytes each
    this.fftUniformBufs = Array.from({ length: 6 }, (_, i) => {
      const buf = d.createBuffer({
        size: 16,
        usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
      });
      // axis: 0→X, 1→Y, 2→Z; inverse: 0 for fwd (i<3), 1 for inv (i>=3)
      const axis = i < 3 ? i : (5 - i); // fwd: 0,1,2; inv: 2,1,0
      const inverse = i >= 3 ? 1 : 0;
      d.queue.writeBuffer(buf, 0, new Uint32Array([axis, inverse, N, 0]));
      return buf;
    });

    // Observable uniform: L, dx, N → 12 bytes → pad to 16
    this.obsUniformBuf = d.createBuffer({
      size: 16,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
    this.device.queue.writeBuffer(
      this.obsUniformBuf, 0,
      new Float32Array([L / 2, DX]),
    );
    this.device.queue.writeBuffer(
      this.obsUniformBuf, 8,
      new Uint32Array([N, 0]),
    );
  }

  private createObservableBuffers(): void {
    const d = this.device;
    const size = N * 4; // 64 floats × 4 bytes
    this.obsZdipBuf = d.createBuffer({
      size,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC,
    });
    this.obsNormBuf = d.createBuffer({
      size,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC,
    });
    this.obsReadbackBuf = d.createBuffer({
      size: size * 2, // zdip + norm
      usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST,
    });
  }

  // ── Uniform updates (called each frame from Zustand) ──────────────────────
  updateUniforms(u: SimUniforms): void {
    if (!this.initialized) return;
    const d = this.device;

    // Potential uniform
    const potData = new ArrayBuffer(48);
    const potF = new Float32Array(potData);
    const potU = new Uint32Array(potData);
    potF[0] = u.dt;
    potF[1] = u.time;
    potF[2] = u.omega;
    potF[3] = u.laserEnabled ? u.amplitude : 0.0;
    potU[4] = u.polarization;
    potF[5] = L / 2;
    potF[6] = DX;
    potF[7] = COULOMB_SOFTCORE;
    potU[8] = N;
    d.queue.writeBuffer(this.potUniformBuf, 0, potData);

    // Kinetic uniform
    const kinData = new ArrayBuffer(16);
    const kinF = new Float32Array(kinData);
    const kinU = new Uint32Array(kinData);
    kinF[0] = u.dt;
    kinF[1] = L;
    kinU[2] = N;
    d.queue.writeBuffer(this.kineticUniformBuf, 0, kinData);
  }

  // ── Full split-operator step ───────────────────────────────────────────────
  step(uniforms: SimUniforms): void {
    if (!this.initialized) return;
    this.updateUniforms(uniforms);

    const d = this.device;
    const enc = d.createCommandEncoder();

    // Helper to get GPUTextureView for a Storage3DTexture
    // Three.js Storage3DTexture wraps a GPUTexture accessible via renderer internals.
    // We store the raw GPUTexture references separately after init.
    // (See initTextures below)

    // 9-step split operator:
    // 1. potHalf (read→write), swap
    this.dispatchPotential(enc, false);
    // 2. fwd FFT X, Y, Z — each: read→write, swap
    this.dispatchFFT(enc, 0, false);
    this.dispatchFFT(enc, 1, false);
    this.dispatchFFT(enc, 2, false);
    // 3. kinetic full — read→write, swap
    this.dispatchKinetic(enc);
    // 4. inv FFT Z, Y, X
    this.dispatchFFT(enc, 2, true);
    this.dispatchFFT(enc, 1, true);
    this.dispatchFFT(enc, 0, true);
    // 5. potHalf
    this.dispatchPotential(enc, false);

    d.queue.submit([enc.finish()]);
  }

  private dispatchPotential(enc: GPUCommandEncoder, _inv: boolean): void {
    // Implemented via raw GPU textures — see WorkspaceController
    void enc; void _inv;
  }

  private dispatchFFT(enc: GPUCommandEncoder, _axis: number, _inv: boolean): void {
    void enc; void _axis; void _inv;
  }

  private dispatchKinetic(enc: GPUCommandEncoder): void {
    void enc;
  }

  isReady(): boolean { return this.initialized; }

  dispose(): void {
    this.potUniformBuf?.destroy();
    this.kineticUniformBuf?.destroy();
    this.fftUniformBufs?.forEach(b => b.destroy());
    this.obsUniformBuf?.destroy();
    this.obsZdipBuf?.destroy();
    this.obsNormBuf?.destroy();
    this.obsReadbackBuf?.destroy();
  }
}
