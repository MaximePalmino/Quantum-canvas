"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import type { Observables } from "@/gpu/TDSEStep";

export interface ObservablesHistory {
  energy:  number[];   // last 200 samples (Hartree)
  dipoleZ: number[];   // last 200 samples (Bohr)
  norm:    number[];   // last 200 samples (dimensionless)
}

const MAX_HISTORY = 200;

/**
 * React hook that consumes observables pushed by ObservablesReader.
 * Returns the latest scalar values plus rolling 200-point history arrays
 * for the chart components.
 *
 * Usage: pass the `push` function to ObservablesReader.setCallback()
 * inside the workspace's animation loop.
 */
export function useObservables() {
  const [latest, setLatest] = useState<Observables>({
    dipoleZ: 0,
    norm: 1,
    energy: -0.5,
  });

  const historyRef = useRef<ObservablesHistory>({
    energy:  [],
    dipoleZ: [],
    norm:    [],
  });

  const [history, setHistory] = useState<ObservablesHistory>({
    energy:  [],
    dipoleZ: [],
    norm:    [],
  });

  /** Call this from ObservablesReader.setCallback() */
  const push = useCallback((obs: Observables) => {
    setLatest(obs);

    const h = historyRef.current;
    h.energy.push(obs.energy);
    h.dipoleZ.push(obs.dipoleZ);
    h.norm.push(obs.norm);

    // Keep only the last MAX_HISTORY points
    if (h.energy.length > MAX_HISTORY)  h.energy  = h.energy.slice(-MAX_HISTORY);
    if (h.dipoleZ.length > MAX_HISTORY) h.dipoleZ = h.dipoleZ.slice(-MAX_HISTORY);
    if (h.norm.length > MAX_HISTORY)    h.norm    = h.norm.slice(-MAX_HISTORY);

    // Shallow copy to trigger re-render in chart components (~10 Hz)
    setHistory({ energy: [...h.energy], dipoleZ: [...h.dipoleZ], norm: [...h.norm] });
  }, []);

  /** Clear history on orbital reset */
  const clearHistory = useCallback(() => {
    historyRef.current = { energy: [], dipoleZ: [], norm: [] };
    setHistory({ energy: [], dipoleZ: [], norm: [] });
    setLatest({ dipoleZ: 0, norm: 1, energy: -0.5 });
  }, []);

  return { latest, history, push, clearHistory };
}
