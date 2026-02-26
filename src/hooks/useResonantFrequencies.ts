"use client";

import { useMemo } from "react";
import { HYDROGEN_TRANSITIONS, LASER_OMEGA_MIN, LASER_OMEGA_MAX } from "@/lib/constants";

export interface ResonanceTick {
  label:  string;  // e.g. "1s→2p"
  omega:  number;  // atomic units
  /** Normalised position [0,1] along the slider range */
  position: number;
}

/**
 * Derives slider tick-mark positions for all hydrogen resonant frequencies
 * within the visible laser frequency range [LASER_OMEGA_MIN, LASER_OMEGA_MAX].
 */
export function useResonantFrequencies(): ResonanceTick[] {
  return useMemo(() => {
    const range = LASER_OMEGA_MAX - LASER_OMEGA_MIN;
    return HYDROGEN_TRANSITIONS
      .filter(t => t.omega >= LASER_OMEGA_MIN && t.omega <= LASER_OMEGA_MAX)
      .map(t => ({
        label:    t.label,
        omega:    t.omega,
        position: (t.omega - LASER_OMEGA_MIN) / range,
      }));
  }, []);
}
