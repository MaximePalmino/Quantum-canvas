import * as THREE from "three/webgpu";
import { N, L, DX } from "@/lib/constants";
import type { OrbitalState } from "@/lib/analyticalWavefunctions";

// Re-export for convenience
export { N, L, DX };

/**
 * Manages two rg32float Storage3DTextures for ping-pong time-stepping.
 * Format: RGFormat + FloatType → maps to rg32float in WebGPU.
 */
export class WavefunctionBuffer {
  readonly textures: [THREE.Storage3DTexture, THREE.Storage3DTexture];
  private pingIndex = 0;

  constructor() {
    this.textures = [
      this.makeTexture(),
      this.makeTexture(),
    ];
  }

  private makeTexture(): THREE.Storage3DTexture {
    const tex = new (THREE as any).Storage3DTexture(N, N, N);
    tex.format = THREE.RGFormat;
    tex.type   = THREE.FloatType;
    tex.minFilter = THREE.NearestFilter;
    tex.magFilter = THREE.NearestFilter;
    tex.needsUpdate = true;
    return tex;
  }

  /** Current read texture (source for this step) */
  get read(): THREE.Storage3DTexture {
    return this.textures[this.pingIndex];
  }

  /** Current write texture (destination for this step) */
  get write(): THREE.Storage3DTexture {
    return this.textures[1 - this.pingIndex];
  }

  /** Swap ping/pong after a complete step */
  swap(): void {
    this.pingIndex = 1 - this.pingIndex;
  }

  dispose(): void {
    this.textures[0].dispose();
    this.textures[1].dispose();
  }
}
