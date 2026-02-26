/**
 * Physical constants for the simulation.
 * All values in Hartree atomic units:
 *   ℏ = 1,  mₑ = 1,  e = 1,  a₀ = 1
 */

// Grid dimensions
export const N = 64;                       // Points per axis
export const L = 40.0;                     // Box size in Bohr radii (-20 to +20)
export const DX = L / N;                   // Grid spacing: 0.625 Bohr
export const DX3 = DX * DX * DX;          // Volume element

// Time stepping
export const DT = 0.01;                    // Atomic time units per step

// Soft-core Coulomb cutoff (prevents 1/r divergence at origin)
export const COULOMB_SOFTCORE = 0.5 * DX; // Half a grid cell

// Grid coordinate helpers (returns coordinate in Bohr for grid index i)
export function gridCoord(i: number): number {
  return -L / 2 + i * DX;
}

// k-space coordinate for index i (natural FFT ordering)
export function kCoord(i: number): number {
  return i < N / 2
    ? (2 * Math.PI * i) / L
    : (2 * Math.PI * (i - N)) / L;
}

// Hydrogen energy levels E_n = -0.5 / n² (Hartree)
export function hydrogenEnergy(n: number): number {
  return -0.5 / (n * n);
}

// Resonant transition frequency between levels n1 and n2 (Hartree)
export function transitionFrequency(n1: number, n2: number): number {
  return Math.abs(hydrogenEnergy(n1) - hydrogenEnergy(n2));
}

// All notable hydrogen transition frequencies for the slider
export const HYDROGEN_TRANSITIONS: Array<{
  label: string;
  omega: number;
  from: number;
  to: number;
}> = [
  { label: "1s→2p", omega: transitionFrequency(1, 2), from: 1, to: 2 },
  { label: "1s→3p", omega: transitionFrequency(1, 3), from: 1, to: 3 },
  { label: "1s→4p", omega: transitionFrequency(1, 4), from: 1, to: 4 },
  { label: "2s→3p", omega: transitionFrequency(2, 3), from: 2, to: 3 },
  { label: "2s→4p", omega: transitionFrequency(2, 4), from: 2, to: 4 },
  { label: "3s→4p", omega: transitionFrequency(3, 4), from: 3, to: 4 },
];

// Laser control ranges
export const LASER_OMEGA_MIN = 0.01;
export const LASER_OMEGA_MAX = 0.60;
export const LASER_E0_MIN    = 0.0;
export const LASER_E0_MAX    = 0.1;

// Rendering
export const RAYMARCH_STEPS  = 128;
export const RAYMARCH_SIGMA  = 80.0;  // Absorption coefficient for volume rendering
export const GAMMA_EXPONENT  = 0.4;   // Density gamma correction for faint tail visibility
