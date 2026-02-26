import { N, DX3, gridCoord } from "@/lib/constants";
import { psiComplex } from "@/lib/analyticalWavefunctions";
import type { OrbitalState } from "@/lib/analyticalWavefunctions";

/**
 * Builds a Float32Array (Re, Im) × N³ for the chosen orbital state.
 *
 * For m=0 (real tesseral) states Im=0 at t=0.
 * For m≠0 (complex spherical harmonic) states Im≠0 at t=0, encoding the
 * initial phase winding m·φ.
 *
 * The array is L²-normalised: Σ (Re²+Im²) · dx³ = 1
 * (matches what the TDSE expects — the norm printed in SimStatusHUD should read ≈1.0)
 *
 * Layout: x-major → y → z (matches GPU texture storage order)
 * Total size: N³ × 2 × 4 bytes = 64³ × 8 = 2,097,152 bytes ≈ 2.1 MB
 */
export function buildAnalyticalBuffer(state: OrbitalState): Float32Array {
  const total = N * N * N;
  const reArr = new Float32Array(total);
  const imArr = new Float32Array(total);
  let idx = 0;

  // First pass: evaluate ψ = Re + i·Im at every grid point
  for (let iz = 0; iz < N; iz++) {
    for (let iy = 0; iy < N; iy++) {
      for (let ix = 0; ix < N; ix++) {
        const { re, im } = psiComplex(state, gridCoord(ix), gridCoord(iy), gridCoord(iz));
        reArr[idx] = re;
        imArr[idx] = im;
        idx++;
      }
    }
  }

  // Compute Σ (Re²+Im²) · dx³  (discrete L² norm squared)
  let norm2 = 0.0;
  for (let i = 0; i < total; i++) norm2 += reArr[i] * reArr[i] + imArr[i] * imArr[i];
  norm2 *= DX3;

  // Scale factor so that Σ |ψ_j · scale|² · dx³ = 1
  const scale = norm2 > 0 ? 1.0 / Math.sqrt(norm2) : 1.0;

  // Second pass: write (Re, Im) interleaved with proper normalisation
  const buf = new Float32Array(total * 2);
  for (let i = 0; i < total; i++) {
    buf[i * 2]     = reArr[i] * scale;
    buf[i * 2 + 1] = imArr[i] * scale;
  }

  return buf;
}
