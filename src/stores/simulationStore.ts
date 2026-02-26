import { create } from "zustand";
import type { OrbitalState } from "@/lib/analyticalWavefunctions";

export type VizMode = "3d-volume" | "2d-slice";
export type ColorMode = "domain" | "density";

interface SimulationState {
  // Playback
  playing: boolean;
  stepsPerFrame: number; // 1, 2, 4, or 8

  // Current quantum state label
  stateLabel: OrbitalState;

  // Visualization
  vizMode: VizMode;
  colorMode: ColorMode;

  // Scene overlay visibility
  showLaser:  boolean;
  showPhotons: boolean;

  // GPU readiness flag (set by workspace once GPU is initialised)
  gpuReady: boolean;

  // Whether WebGPU is active (false = WebGL fallback mode)
  webgpuActive: boolean;

  // Actions
  setPlaying: (v: boolean) => void;
  setStepsPerFrame: (v: number) => void;
  setStateLabel: (v: OrbitalState) => void;
  setVizMode: (v: VizMode) => void;
  setColorMode: (v: ColorMode) => void;
  setShowLaser: (v: boolean) => void;
  setShowPhotons: (v: boolean) => void;
  setGpuReady: (v: boolean) => void;
  setWebgpuActive: (v: boolean) => void;
  reset: () => void;
}

const defaults = {
  playing: false,
  stepsPerFrame: 1,
  stateLabel: "1s" as OrbitalState,  // valid for all OrbitalState variants
  vizMode: "3d-volume" as VizMode,
  colorMode: "domain" as ColorMode,
  showLaser: true,
  showPhotons: true,
  gpuReady: false,
  webgpuActive: false,
};

export const useSimulationStore = create<SimulationState>((set) => ({
  ...defaults,

  setPlaying:       (v) => set({ playing: v }),
  setStepsPerFrame: (v) => set({ stepsPerFrame: v }),
  setStateLabel:    (v) => set({ stateLabel: v }),
  setVizMode:       (v) => set({ vizMode: v }),
  setColorMode:     (v) => set({ colorMode: v }),
  setShowLaser:     (v) => set({ showLaser: v }),
  setShowPhotons:   (v) => set({ showPhotons: v }),
  setGpuReady:      (v) => set({ gpuReady: v }),
  setWebgpuActive:  (v) => set({ webgpuActive: v }),
  reset: () => set({ ...defaults, gpuReady: true }),
}));
