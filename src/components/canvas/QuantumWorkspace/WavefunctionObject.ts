/**
 * WavefunctionObject.ts
 *
 * Creates and manages the 3D volume mesh that renders the wavefunction.
 *
 * WebGPU path: uses Three.js RawShaderMaterial with WGSL-compatible uniforms
 *   feeding from the live rg32float 3D storage texture (via a WebGPU external
 *   texture view sampled in the fragment shader as a 3D sampler).
 *
 *   Since Three.js WebGPURenderer's material system doesn't yet expose raw
 *   WGSL shaders trivially, we use a ShaderNodeMaterial (TSL) that reads the
 *   texture via textureLoad and does domain coloring inline.
 *
 * WebGL path: uses RawShaderMaterial with the analytical GLSL raymarcher.
 *
 * Both paths use the same BoxGeometry and front-face culling trick for inside-out
 * raymarching (camera inside the box renders back faces).
 */

import * as THREE from "three";
import { L, RAYMARCH_STEPS, RAYMARCH_SIGMA, ORBITAL_STATE_INDEX } from "@/lib/wavefunctionObjectConstants";

import vertSrc from "@/gpu/glsl/raymarch.vert.glsl";
import fragSrc from "@/gpu/glsl/analyticalRaymarch.frag.glsl";

// Re-export so workspace can update them
export interface WavefunctionUniforms {
  state:        number;
  time:         number;
  colorMode:    number;
  vizMode:      number;
  // Laser coupling (drives animated superposition in WebGL fallback)
  laserEnabled:    number;  // 0 or 1
  laserAmplitude:  number;  // E₀
  laserOmega:      number;  // ω (a.u.)
  omegaRes:        number;  // resonant ω for current state→next transition (a.u.)
  laserPolarization: number; // 0 = linear, 1 = circular
  // ── New color/viz uniforms ──────────────────────────────────────────────────
  colorScheme:  number;
  colorPosReal: [number, number, number];
  colorNegReal: [number, number, number];
  colorPosImag: [number, number, number];
  colorNegImag: [number, number, number];
  spectralHue:  number;
  brightness:   number;
  contrast:     number;
  gamma:        number;
  sigma:        number;
}

export class WavefunctionObject {
  readonly mesh: THREE.Mesh;
  private mat:   THREE.RawShaderMaterial;
  private _webgpu: boolean;

  constructor(webgpu: boolean) {
    this._webgpu = webgpu;

    const geo = new THREE.BoxGeometry(L, L, L);

    if (webgpu) {
      // WebGPU: use a placeholder material — the actual texture binding is done
      // by the workspace animation loop via updateWebGPUTexture().
      // We keep RawShaderMaterial with the same GLSL so the box renders something
      // while the GPU warms up, then swap to TSL once texture is bound.
      // TODO Phase 9 full TSL integration: for now fall through to WebGL material.
      this.mat = this.buildGLSLMaterial();
    } else {
      this.mat = this.buildGLSLMaterial();
    }

    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.renderOrder = 0;
    // Render back faces so when camera is inside the box we still see it
    this.mat.side = THREE.BackSide;
  }

  private buildGLSLMaterial(): THREE.RawShaderMaterial {
    return new THREE.RawShaderMaterial({
      vertexShader:   vertSrc,
      fragmentShader: fragSrc,
      transparent:    true,
      depthWrite:     false,
      blending:       THREE.NormalBlending,
      uniforms: {
        // Scene
        u_halfL:          { value: L / 2 },
        u_sigma:          { value: RAYMARCH_SIGMA },
        u_steps:          { value: RAYMARCH_STEPS },
        u_time:           { value: 0.0 },
        u_state:          { value: 0 },
        // Laser coupling for fallback animation
        u_laserEnabled:      { value: 0 },
        u_laserAmplitude:    { value: 0.0 },
        u_laserOmega:        { value: 0.0 },
        u_omegaRes:          { value: 0.375 }, // 1s→2p resonance (a.u.) as safe default
        u_laserPolarization: { value: 0 },     // 0=linear, 1=circular
        // Legacy
        u_colorMode:      { value: 0 },
        u_vizMode:        { value: 0 },
        // Color scheme
        u_colorScheme:    { value: 0 },
        u_colorPosReal:   { value: new THREE.Vector3(0.118, 0.565, 1.0) },
        u_colorNegReal:   { value: new THREE.Vector3(1.0,   0.176, 0.176) },
        u_colorPosImag:   { value: new THREE.Vector3(0.0,   1.0,   0.8) },
        u_colorNegImag:   { value: new THREE.Vector3(1.0,   0.549, 0.0) },
        u_spectralHue:    { value: 275.0 },
        // Post-processing
        u_brightness:     { value: 1.0 },
        u_contrast:       { value: 1.0 },
        u_gamma:          { value: 0.4 },
      },
    });
  }

  updateUniforms(u: Partial<WavefunctionUniforms>): void {
    const uni = this.mat.uniforms;
    if (u.state          !== undefined) uni.u_state.value          = u.state;
    if (u.time           !== undefined) uni.u_time.value           = u.time;
    if (u.laserEnabled      !== undefined) uni.u_laserEnabled.value      = u.laserEnabled;
    if (u.laserAmplitude    !== undefined) uni.u_laserAmplitude.value    = u.laserAmplitude;
    if (u.laserOmega        !== undefined) uni.u_laserOmega.value        = u.laserOmega;
    if (u.omegaRes          !== undefined) uni.u_omegaRes.value          = u.omegaRes;
    if (u.laserPolarization !== undefined) uni.u_laserPolarization.value = u.laserPolarization;
    if (u.colorMode      !== undefined) {
      uni.u_colorMode.value   = u.colorMode;
      uni.u_colorScheme.value = u.colorMode;
    }
    if (u.vizMode        !== undefined) uni.u_vizMode.value        = u.vizMode;
    if (u.colorScheme    !== undefined) uni.u_colorScheme.value    = u.colorScheme;
    if (u.colorPosReal   !== undefined) uni.u_colorPosReal.value.set(...u.colorPosReal);
    if (u.colorNegReal   !== undefined) uni.u_colorNegReal.value.set(...u.colorNegReal);
    if (u.colorPosImag   !== undefined) uni.u_colorPosImag.value.set(...u.colorPosImag);
    if (u.colorNegImag   !== undefined) uni.u_colorNegImag.value.set(...u.colorNegImag);
    if (u.spectralHue    !== undefined) uni.u_spectralHue.value    = u.spectralHue;
    if (u.brightness     !== undefined) uni.u_brightness.value     = u.brightness;
    if (u.contrast       !== undefined) uni.u_contrast.value       = u.contrast;
    if (u.gamma          !== undefined) uni.u_gamma.value          = u.gamma;
    if (u.sigma          !== undefined) uni.u_sigma.value          = u.sigma;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mat.dispose();
  }
}
