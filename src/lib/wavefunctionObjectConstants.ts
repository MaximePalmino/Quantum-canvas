/**
 * Re-exports physics constants needed by WavefunctionObject.ts
 * (avoids a circular import through the full constants module).
 */
export { L, RAYMARCH_STEPS, RAYMARCH_SIGMA } from "@/lib/constants";

/** Map OrbitalState string → integer index for the GLSL uniform */
export const ORBITAL_STATE_INDEX: Record<string, number> = {
  "1s":  0,
  "2s":  1,
  "2p0": 2,
  "2p1": 3,
  "3d0": 4,
  "3d1": 5,
  "3d2": 6,
  "4f0": 7,
  "4f1": 8,
};
