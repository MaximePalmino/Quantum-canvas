/**
 * vizStore.ts
 *
 * All visualization / rendering parameters that live independent of the
 * simulation physics.  Drives GLSL uniforms in the fragment shader directly.
 *
 * colorScheme selects which mapping to use:
 *   "domain"      — standard quantum chemistry domain coloring (HSL wheel)
 *                   color = f(phase angle of ψ)
 *   "custom"      — user-defined 4-stop colors for +Re, -Re, +Im, -Im
 *   "spectral"    — hue matches the visible emission wavelength of the state
 *                   (Balmer Hα red for 2p, Lyman UV violet for 1s, etc.)
 *   "density"     — monochrome: brightness = |ψ|²  (no phase info)
 *   "phase-wheel" — smooth HSL wheel (standard complex-analysis convention)
 *
 * phaseColors is used only when colorScheme === "custom".
 * Each entry is a CSS hex string "#rrggbb".
 */

import { create } from "zustand";

export type ColorScheme = "domain" | "custom" | "spectral" | "density" | "phase-wheel";

export interface VizParams {
  colorScheme:  ColorScheme;
  brightness:   number;   // 0.1 – 3.0,  default 1.0
  contrast:     number;   // 0.5 – 3.0,  default 1.0
  gamma:        number;   // 0.1 – 2.0,  default 0.4  (density gamma exponent)
  sigma:        number;   // 10  – 200,   default 80   (absorption / opacity)
  // 4 user-defined phase colors (only active in "custom" scheme)
  colorPosReal: string;   // default "#1e90ff"  +Re(ψ)
  colorNegReal: string;   // default "#ff2d2d"  -Re(ψ)
  colorPosImag: string;   // default "#00ffcc"  +Im(ψ)
  colorNegImag: string;   // default "#ff8c00"  -Im(ψ)
}

interface VizStore extends VizParams {
  setColorScheme:  (v: ColorScheme) => void;
  setBrightness:   (v: number) => void;
  setContrast:     (v: number) => void;
  setGamma:        (v: number) => void;
  setSigma:        (v: number) => void;
  setColorPosReal: (v: string) => void;
  setColorNegReal: (v: string) => void;
  setColorPosImag: (v: string) => void;
  setColorNegImag: (v: string) => void;
  resetDefaults:   () => void;
}

const DEFAULTS: VizParams = {
  colorScheme:  "domain",
  brightness:   1.0,
  contrast:     1.0,
  gamma:        0.4,
  sigma:        80.0,
  colorPosReal: "#1e90ff",
  colorNegReal: "#ff2d2d",
  colorPosImag: "#00ffcc",
  colorNegImag: "#ff8c00",
};

/**
 * Per-orbital rendering overrides.
 * m≠0 states share similar spatial extents with their m=0 counterparts
 * at the same n, so inherit the same viz params.
 */
export const STATE_VIZ_OVERRIDES: Record<string, Partial<Pick<VizParams, "brightness" | "sigma" | "gamma">>> = {
  "1s":  { brightness: 1.0, sigma: 80,  gamma: 0.4  },
  "2s":  { brightness: 1.0, sigma: 80,  gamma: 0.4  },
  "2p0": { brightness: 1.8, sigma: 140, gamma: 0.35 },
  "2p1": { brightness: 1.8, sigma: 140, gamma: 0.35 },
  "3d0": { brightness: 2.2, sigma: 160, gamma: 0.30 },
  "3d1": { brightness: 2.2, sigma: 160, gamma: 0.30 },
  "3d2": { brightness: 2.2, sigma: 160, gamma: 0.30 },
  "4f0": { brightness: 1.4, sigma: 110, gamma: 0.38 },
  "4f1": { brightness: 1.4, sigma: 110, gamma: 0.38 },
};

export const useVizStore = create<VizStore>((set) => ({
  ...DEFAULTS,
  setColorScheme:  (v) => set({ colorScheme: v }),
  setBrightness:   (v) => set({ brightness: v }),
  setContrast:     (v) => set({ contrast: v }),
  setGamma:        (v) => set({ gamma: v }),
  setSigma:        (v) => set({ sigma: v }),
  setColorPosReal: (v) => set({ colorPosReal: v }),
  setColorNegReal: (v) => set({ colorNegReal: v }),
  setColorPosImag: (v) => set({ colorPosImag: v }),
  setColorNegImag: (v) => set({ colorNegImag: v }),
  resetDefaults:   () => set({ ...DEFAULTS }),
}));

/** Convert a CSS hex "#rrggbb" → THREE-ready [r,g,b] floats 0..1 */
export function hexToVec3(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  const r = parseInt(h.slice(0, 2), 16) / 255;
  const g = parseInt(h.slice(2, 4), 16) / 255;
  const b = parseInt(h.slice(4, 6), 16) / 255;
  return [r, g, b];
}
