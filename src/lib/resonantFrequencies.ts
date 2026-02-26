import { HYDROGEN_TRANSITIONS } from "./constants";

export { HYDROGEN_TRANSITIONS };

export type { } from "./constants";

/**
 * Returns the resonant transition frequencies for display on the laser slider.
 * Each entry includes a normalised position [0,1] for the slider tick placement.
 */
export function resonantFrequenciesForSlider(
  omegaMin: number,
  omegaMax: number
) {
  return HYDROGEN_TRANSITIONS
    .filter(t => t.omega >= omegaMin && t.omega <= omegaMax)
    .map(t => ({
      ...t,
      position: (t.omega - omegaMin) / (omegaMax - omegaMin),
    }));
}
