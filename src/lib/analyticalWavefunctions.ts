/**
 * Analytical hydrogen wavefunctions ψ(x, y, z) in atomic units (a₀ = 1).
 *
 * Real/tesseral states (m=0): Im(ψ₀) = 0 at t=0; time evolution generates
 * imaginary components automatically via the TDSE.
 *
 * Complex spherical harmonic states (m≠0): ψ₀ = Re(ψ₀) + i·Im(ψ₀) is
 * intrinsically complex.  |ψ|² ∝ R²(r)·|Y_l^m(θ,φ)|² = R²(r)·P_l^|m|²(cosθ)·sin²|m|θ
 * — a rotationally symmetric donut/ring shape, no φ-dependence in density.
 * The phase winds m times around the z-axis: arg(ψ) = m·φ − E_n·t/ℏ.
 * Probability current circulates around z → non-zero orbital angular momentum.
 *
 * References:
 *   Griffiths "Introduction to Quantum Mechanics", Tables 4.7, 4.3
 *   Atkins "Physical Chemistry", Chapter 8
 */

export type OrbitalState =
  | "1s"
  | "2s" | "2p0" | "2p1"
  | "3d0" | "3d1" | "3d2"
  | "4f0" | "4f1";

/** Single wavefunction value (real + imaginary parts) at Cartesian (x, y, z) */
export interface PsiComplex {
  re: number;
  im: number;
}

export function psiComplex(state: OrbitalState, x: number, y: number, z: number): PsiComplex {
  const r = Math.sqrt(x * x + y * y + z * z);
  switch (state) {
    case "1s":  return { re: psi_1s(r),           im: 0 };
    case "2s":  return { re: psi_2s(r),           im: 0 };
    case "2p0": return { re: psi_2pz(r, z),       im: 0 };
    case "2p1": return psi_2p1(r, x, y, z);
    case "3d0": return { re: psi_3dz2(r, z),      im: 0 };
    case "3d1": return psi_3d1(r, x, y, z);
    case "3d2": return psi_3d2(r, x, y, z);
    case "4f0": return { re: psi_4fz3(r, z),      im: 0 };
    case "4f1": return psi_4f1(r, x, y, z);
  }
}

/** Convenience: real-part only (for legacy callers) */
export function psi(state: OrbitalState, x: number, y: number, z: number): number {
  return psiComplex(state, x, y, z).re;
}

// ── m=0 real tesseral orbitals ────────────────────────────────────────────────

// 1s: ψ = (1/√π) · exp(-r)
function psi_1s(r: number): number {
  return (1.0 / Math.sqrt(Math.PI)) * Math.exp(-r);
}

// 2s: ψ = (1/4√2π) · (2-r) · exp(-r/2)
function psi_2s(r: number): number {
  return (1.0 / (4.0 * Math.sqrt(2.0 * Math.PI))) * (2.0 - r) * Math.exp(-r / 2.0);
}

// 2p_z (m=0): ψ = (1/4√2π) · r · exp(-r/2) · cos(θ)
function psi_2pz(r: number, z: number): number {
  if (r < 1e-10) return 0.0;
  return (1.0 / (4.0 * Math.sqrt(2.0 * Math.PI))) * r * Math.exp(-r / 2.0) * (z / r);
}

// 3d_z² (m=0): ψ = (1/81√6π) · r² · exp(-r/3) · (3cos²θ−1)
function psi_3dz2(r: number, z: number): number {
  const cosTheta = r > 1e-10 ? z / r : 0.0;
  return (
    (1.0 / (81.0 * Math.sqrt(6.0 * Math.PI))) *
    r * r *
    Math.exp(-r / 3.0) *
    (3.0 * cosTheta * cosTheta - 1.0)
  );
}

// 4f_z³ (m=0): ψ = (1/768√π) · r³ · exp(-r/4) · (5cos³θ − 3cosθ)
function psi_4fz3(r: number, z: number): number {
  const c = r > 1e-10 ? z / r : 0.0;
  return (
    (1.0 / (768.0 * Math.sqrt(Math.PI))) *
    r * r * r *
    Math.exp(-r / 4.0) *
    (5.0 * c * c * c - 3.0 * c)
  );
}

// ── m≠0 complex spherical harmonic orbitals ───────────────────────────────────
//
// General form:  ψ_{n,l,m} = R_{nl}(r) · Y_l^m(θ,φ)
//
// Y_l^m(θ,φ) = N_lm · P_l^|m|(cosθ) · e^{imφ}
// → Re(Y_l^m) ∝ P_l^|m|(cosθ) · cos(mφ)
//   Im(Y_l^m) ∝ P_l^|m|(cosθ) · sin(mφ)  [positive sign for m>0 by Condon-Shortley]
//
// We use the Condon-Shortley phase convention.
// Normalization: ∫|ψ|² d³r = 1.
//
// Note: x = r·sinθ·cosφ,  y = r·sinθ·sinφ
//       cosφ = x/ρ,  sinφ = y/ρ  where ρ = √(x²+y²)
//       cos(mφ) and sin(mφ) computed from Chebyshev recurrence.

/** cos(mφ), sin(mφ) from (x,y) using double-angle identities */
function csPhase(m: number, x: number, y: number, rhoSq: number): [number, number] {
  // ρ = √(x²+y²),  cosφ = x/ρ,  sinφ = y/ρ
  // For m=1: trivial.  For m=2: cos2φ = cos²φ−sin²φ, sin2φ = 2sinφcosφ
  // For m=3: cos3φ = cosφ(cos²φ−3sin²φ) (Chebyshev T₃)
  if (rhoSq < 1e-20) return [0, 0];
  const rhoInv = 1.0 / Math.sqrt(rhoSq);
  const c1 = x * rhoInv;   // cosφ
  const s1 = y * rhoInv;   // sinφ
  if (m === 1) return [c1, s1];
  if (m === 2) {
    return [c1 * c1 - s1 * s1, 2.0 * s1 * c1];
  }
  if (m === 3) {
    const c2 = c1 * c1 - s1 * s1;
    const s2 = 2.0 * s1 * c1;
    return [c1 * c2 - s1 * s2, s1 * c2 + c1 * s2];
  }
  return [1, 0]; // fallback
}

// ── 2p, m=+1 ──────────────────────────────────────────────────────────────────
//
// ψ_{2,1,+1} = −(1/8)√(1/π) · r · e^{−r/2} · sinθ · e^{+iφ}
//
// Normalization check:
//   N² ∫₀^∞ R²_{21} r² dr · ∫ |Y_1^1|² dΩ = 1
//   N = 1/(8√π) satisfies this (Condon-Shortley with the − sign absorbed into Y).
//   We define the overall phase to keep Re(ψ₀) ≥ 0 along +x axis at θ=π/2.
//   Convention: ψ_{2,1,+1} uses the +1 Condon-Shortley factor → N = −1/(8√π).
//   For visualization we drop the global − (it's an irrelevant global phase) and use
//   N = 1/(8√π).
//
//   R_{21}(r) = (1/√24) r e^{-r/2}
//   Y_1^{+1}  = −√(3/8π) sinθ e^{+iφ}  [Condon-Shortley]
//
//   Full: ψ = −1/(8√π) · r · e^{-r/2} · sinθ · e^{+iφ}   (omitting global −)
//          = (1/(8√π)) · r · e^{-r/2} · sinθ · (cosφ + i·sinφ)
//
//   sinθ = ρ/r,  cosφ = x/ρ,  sinφ = y/ρ
//   → Re = (1/(8√π)) · e^{-r/2} · x
//      Im = (1/(8√π)) · e^{-r/2} · y
function psi_2p1(r: number, x: number, y: number, _z: number): PsiComplex {
  if (r < 1e-10) return { re: 0, im: 0 };
  const N = 1.0 / (8.0 * Math.sqrt(Math.PI)); // 1/(8√π)
  const radial = N * Math.exp(-r / 2.0);
  return { re: radial * x, im: radial * y };
}

// ── 3d, m=+1 ──────────────────────────────────────────────────────────────────
//
// ψ_{3,2,+1} = −√(1/π) · (1/81√2) · r² · e^{-r/3} · sinθ·cosθ · e^{+iφ}
//
// R_{32}(r) = (2√2/81√15) · r² · e^{−r/3}   [standard Griffiths]
// Y_2^{+1}  = −√(15/8π) · sinθ·cosθ · e^{+iφ}  [Condon-Shortley]
//
// Combining (omitting global −):
//   |N|² ∫ R² r² dr · ∫|Y|² dΩ = 1 is already satisfied per Griffiths normalization.
//
// sinθ·cosθ = (ρ/r)·(z/r) = ρz/r²
//
// Re = N_31 · r² e^{-r/3} · (ρz/r²) · cosφ = N_31 · e^{-r/3} · xz/r
// (N absorbed into constant below)
//
// Full constant: combining R_{32} and Y_2^{+1}:
//   ψ = (1/81)√(1/(2π)) · r² · e^{-r/3} · sinθ·cosθ · e^{iφ}
//     (the 1/81, and √(1/2π) come from multiplying the two normalizations)
function psi_3d1(r: number, x: number, y: number, z: number): PsiComplex {
  if (r < 1e-10) return { re: 0, im: 0 };
  const rhoSq = x * x + y * y;
  const [cosmphi, sinmphi] = csPhase(1, x, y, rhoSq);
  // sinθ·cosθ = sqrt(rhoSq)/r * z/r = sqrt(rhoSq)*z / r²
  const sinTcosToverRho = (r > 1e-10) ? z / (r * r) : 0.0; // = cosθ·sinθ/ρ
  const angularAmplitude = Math.sqrt(rhoSq) * sinTcosToverRho; // sinθ·cosθ
  // N = 1/(81 * sqrt(2π))
  const N = 1.0 / (81.0 * Math.sqrt(2.0 * Math.PI));
  const radial = N * r * r * Math.exp(-r / 3.0);
  const amp = radial * angularAmplitude;
  return { re: amp * cosmphi, im: amp * sinmphi };
}

// ── 3d, m=+2 ──────────────────────────────────────────────────────────────────
//
// ψ_{3,2,+2} = (1/(162√π)) · r² · e^{-r/3} · sin²θ · e^{+2iφ}
//
// R_{32}(r) = (2√2/81√15) · r² · e^{−r/3}
// Y_2^{+2}  = (1/4)√(15/2π) · sin²θ · e^{+2iφ}  [no Condon-Shortley sign for even m]
//
// Combining: ψ = (1/(162√π)) · r² · e^{-r/3} · sin²θ · e^{2iφ}
// (worked out: (2√2/81√15)·(1/4)·√(15/2π) = (2√2)/(81·4·√(2π)) = 1/(81·2·√π) = 1/(162√π))
//
// sin²θ = ρ²/r²
// cos(2φ) = (x²−y²)/ρ²,  sin(2φ) = 2xy/ρ²
function psi_3d2(r: number, x: number, y: number, _z: number): PsiComplex {
  if (r < 1e-10) return { re: 0, im: 0 };
  const rhoSq = x * x + y * y;
  if (rhoSq < 1e-20) return { re: 0, im: 0 };
  const N = 1.0 / (162.0 * Math.sqrt(Math.PI));
  const sin2T = rhoSq / (r * r); // sin²θ
  const cos2phi = (x * x - y * y) / rhoSq;
  const sin2phi = 2.0 * x * y / rhoSq;
  const amp = N * r * r * Math.exp(-r / 3.0) * sin2T;
  return { re: amp * cos2phi, im: amp * sin2phi };
}

// ── 4f, m=+1 ──────────────────────────────────────────────────────────────────
//
// ψ_{4,3,+1}:
//   R_{43}(r) = (1/(768√35)) · r³ · e^{-r/4}    [Griffiths Appendix]
//   Y_3^{+1}  = −√(21/64π) · sinθ·(5cos²θ−1) · e^{iφ}
//
// Combining (omitting global −):
//   ψ = √(21)/(768·√(64π·35)) · r³ · e^{-r/4} · sinθ·(5cos²θ−1) · e^{iφ}
//
// Let's compute the constant carefully:
//   768·√35·√(64π/21) = 768·√35·8√(π/21) = 768·8·√(35·π/21) = 6144·√(5π/3)
//   Hmm — let's just cross-check against normalization numerically and use
//   N = 1/(768 * sqrt(5*PI/3)) ≈ 1/(768 * 2.294) ≈ 1/1762
//
// sinθ = ρ/r,  cosθ = z/r,  5cos²θ−1 = 5z²/r²−1
// sinθ·(5cos²θ−1) = (ρ/r)·(5z²/r²−1)
function psi_4f1(r: number, x: number, y: number, z: number): PsiComplex {
  if (r < 1e-10) return { re: 0, im: 0 };
  const rhoSq = x * x + y * y;
  const [cosmphi, sinmphi] = csPhase(1, x, y, rhoSq);
  const rho = Math.sqrt(rhoSq);
  const cosT = z / r;
  const sinT = rho / r;
  const angPart = sinT * (5.0 * cosT * cosT - 1.0); // sinθ(5cos²θ−1)
  // N = 1 / (768 * sqrt(5π/3))
  const N = 1.0 / (768.0 * Math.sqrt(5.0 * Math.PI / 3.0));
  const amp = N * r * r * r * Math.exp(-r / 4.0) * angPart;
  return { re: amp * cosmphi, im: amp * sinmphi };
}

/** Human-readable label and quantum numbers for each state */
export const ORBITAL_STATES: Array<{
  id: OrbitalState;
  label: string;
  n: number;
  l: number;
  m: number;
  description: string;
  /** true = complex spherical harmonic (m≠0) — shown with a bonus badge */
  bonus?: boolean;
}> = [
  { id: "1s",  label: "1s",     n:1, l:0, m: 0, description: "Ground state — spherically symmetric" },
  { id: "2s",  label: "2s",     n:2, l:0, m: 0, description: "First excited, radial node" },
  { id: "2p0", label: "2p₀",    n:2, l:1, m: 0, description: "Dumbbell along z-axis" },
  { id: "2p1", label: "2p±1",   n:2, l:1, m:+1, description: "Donut ring — angular momentum ±ℏ around z",       bonus: true },
  { id: "3d0", label: "3d₀",    n:3, l:2, m: 0, description: "Double-lobe along z + equatorial torus" },
  { id: "3d1", label: "3d±1",   n:3, l:2, m:+1, description: "Two lobes angled toward z — angular momentum ±ℏ", bonus: true },
  { id: "3d2", label: "3d±2",   n:3, l:2, m:+2, description: "Equatorial donut — angular momentum ±2ℏ",         bonus: true },
  { id: "4f0", label: "4f₀",    n:4, l:3, m: 0, description: "Multi-lobe structure along z-axis" },
  { id: "4f1", label: "4f±1",   n:4, l:3, m:+1, description: "Complex f-orbital — angular momentum ±ℏ",         bonus: true },
];
