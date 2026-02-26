import { create } from "zustand";
import { HYDROGEN_TRANSITIONS } from "@/lib/constants";

export type Polarization = "linear" | "circular";

interface LaserState {
  enabled: boolean;
  omega: number;        // Laser frequency in atomic units
  amplitude: number;    // Field amplitude E₀ in atomic units
  polarization: Polarization;
  time: number;         // Accumulated simulation time (updated by TDSE loop)

  // Actions
  setEnabled:      (v: boolean) => void;
  setOmega:        (v: number) => void;
  setAmplitude:    (v: number) => void;
  setPolarization: (v: Polarization) => void;
  tickTime:        (dt: number) => void;
  resetTime:       () => void;
}

// Default omega = 1s→2p resonance frequency
const defaultOmega = HYDROGEN_TRANSITIONS.find(t => t.label === "1s→2p")?.omega ?? 0.375;

export const useLaserStore = create<LaserState>((set) => ({
  enabled:      false,
  omega:        defaultOmega,
  amplitude:    0.01,
  polarization: "linear",
  time:         0,

  setEnabled:      (v) => set({ enabled: v }),
  setOmega:        (v) => set({ omega: v }),
  setAmplitude:    (v) => set({ amplitude: v }),
  setPolarization: (v) => set({ polarization: v }),
  tickTime:        (dt) => set((s) => ({ time: s.time + dt })),
  resetTime:       () => set({ time: 0 }),
}));
