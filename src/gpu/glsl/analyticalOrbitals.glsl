// ─────────────────────────────────────────────────────────────────────────────
// analyticalOrbitals.glsl — Hydrogen wavefunction values in GLSL
//
// All in atomic units (a₀ = 1).
//
// State index (u_state):
//   0 = 1s        n=1 l=0 m=0   real
//   1 = 2s        n=2 l=0 m=0   real
//   2 = 2p0       n=2 l=1 m=0   real  (dumbbell along z)
//   3 = 2p±1      n=2 l=1 m=+1  complex (donut; angular momentum ±ℏ)
//   4 = 3d0       n=3 l=2 m=0   real  (3dz²)
//   5 = 3d±1      n=3 l=2 m=+1  complex
//   6 = 3d±2      n=3 l=2 m=+2  complex (equatorial ring)
//   7 = 4f0       n=4 l=3 m=0   real  (4fz³)
//   8 = 4f±1      n=4 l=3 m=+1  complex
//
// For complex states psi0() returns only the REAL part at t=0.
// Use psi0Complex() to get vec2(Re, Im).
//
// Include this file in the fragment shader BEFORE calling psi0() or psi0Complex().
// ─────────────────────────────────────────────────────────────────────────────

// State selector uniform — declared here so callers don't need to repeat it.
uniform int u_state;

// ── m=0 real tesseral functions ──────────────────────────────────────────────

float psi_1s(float r) {
  return (1.0 / sqrt(3.14159265)) * exp(-r);
}

float psi_2s(float r) {
  return (1.0 / (4.0 * sqrt(6.28318530))) * (2.0 - r) * exp(-r * 0.5);
}

float psi_2p0(float r, float z) {
  if (r < 1e-7) return 0.0;
  return (1.0 / (4.0 * sqrt(6.28318530))) * r * exp(-r * 0.5) * (z / r);
}

float psi_3d0(float r, float z) {
  float c = (r > 1e-7) ? (z / r) : 0.0;
  return (1.0 / (81.0 * sqrt(18.8495559)))
       * r * r * exp(-r / 3.0)
       * (3.0 * c * c - 1.0);
}

float psi_4f0(float r, float z) {
  float c = (r > 1e-7) ? (z / r) : 0.0;
  return (1.0 / (768.0 * sqrt(3.14159265)))
       * r * r * r * exp(-r * 0.25)
       * (5.0 * c * c * c - 3.0 * c);
}

// ── Complex (m≠0) orbitals — return vec2(Re, Im) ─────────────────────────────
//
// Derivation: ψ_{n,l,m}(r,t=0) = R_{nl}(r) · N_lm · P_l^|m|(cosθ) · e^{imφ}
// → Re = R · N · P · cos(mφ),   Im = R · N · P · sin(mφ)
//
// cos(mφ) and sin(mφ) computed from x,y avoiding atan2 (numerically stable):
//   m=1: cosφ = x/ρ,  sinφ = y/ρ
//   m=2: cos2φ = (x²−y²)/ρ², sin2φ = 2xy/ρ²
// where ρ = sqrt(x²+y²).

// ── 2p, m=+1 ─────────────────────────────────────────────────────────────────
// ψ = (1/(8√π)) · r·e^{-r/2} · sinθ · e^{iφ}
// sinθ·cosφ = x/r,  sinθ·sinφ = y/r
// → Re = (1/(8√π))·e^{-r/2}·x,   Im = (1/(8√π))·e^{-r/2}·y
vec2 psi_2p1(vec3 p) {
  float r = length(p);
  if (r < 1e-7) return vec2(0.0);
  float N = 1.0 / (8.0 * sqrt(3.14159265));
  float rad = N * exp(-r * 0.5);
  return vec2(rad * p.x, rad * p.y);
}

// ── 3d, m=+1 ─────────────────────────────────────────────────────────────────
// ψ = (1/(81√(2π))) · r²·e^{-r/3} · sinθ·cosθ · e^{iφ}
// sinθ·cosθ = ρ·z/r²
// → amp = N·r²·e^{-r/3}·(ρ·z/r²) = N·e^{-r/3}·ρz/1  (but ρ from coords)
// Re = amp·(x/ρ) = N·e^{-r/3}·xz/r²·r² ... simpler: amp·cosφ, amp·sinφ
// where amp = N·e^{-r/3}·(sqrt(x²+y²)·z/r²)·r²  (intermediate)
// Final: Re = N·e^{-r/3}·x·z,   Im = N·e^{-r/3}·y·z
//   (the r²·sinθ·cosθ·cosφ = r²·(ρ/r)·(z/r)·(x/ρ) = xz, similarly Im = yz)
vec2 psi_3d1(vec3 p) {
  float r = length(p);
  if (r < 1e-7) return vec2(0.0);
  float N = 1.0 / (81.0 * sqrt(6.28318530));
  float rad = N * exp(-r / 3.0);
  // r²·sinθ·cosθ·cosφ = xz,   r²·sinθ·cosθ·sinφ = yz
  return vec2(rad * p.x * p.z, rad * p.y * p.z);
}

// ── 3d, m=+2 ─────────────────────────────────────────────────────────────────
// ψ = (1/(162√π)) · r²·e^{-r/3} · sin²θ · e^{2iφ}
// sin²θ·cos2φ = (ρ/r)²·(x²−y²)/ρ² = (x²−y²)/r²
// sin²θ·sin2φ = (ρ/r)²·(2xy)/ρ²   = 2xy/r²
// → Re = N·r²·e^{-r/3}·(x²−y²)/r² = N·e^{-r/3}·(x²−y²)
//    Im = N·r²·e^{-r/3}·2xy/r²      = N·e^{-r/3}·2xy
vec2 psi_3d2(vec3 p) {
  float r = length(p);
  if (r < 1e-7) return vec2(0.0);
  float N = 1.0 / (162.0 * sqrt(3.14159265));
  float rad = N * exp(-r / 3.0);
  float re = rad * (p.x * p.x - p.y * p.y);
  float im = rad * 2.0 * p.x * p.y;
  return vec2(re, im);
}

// ── 4f, m=+1 ─────────────────────────────────────────────────────────────────
// ψ = (1/(768√(5π/3))) · r³·e^{-r/4} · sinθ·(5cos²θ−1) · e^{iφ}
// sinθ·(5cos²θ−1)·cosφ = (ρ/r)·(5z²/r²−1)·(x/ρ) = x·(5z²/r²−1)/r
// sinθ·(5cos²θ−1)·sinφ = y·(5z²/r²−1)/r
// r³·sinθ·(5cos²θ−1)·cosφ = x·(5z²−r²)·r  ... let me redo carefully:
//   r³·(ρ/r)·(5z²/r²−1)·(x/ρ) = r³ · x/r · (5z²/r²−1)
//                               = r² · x · (5z²/r²−1)
//                               = x·(5z²−r²)
// Similarly Im: y·(5z²−r²)
// N = 1/(768·√(5π/3))
vec2 psi_4f1(vec3 p) {
  float r = length(p);
  if (r < 1e-7) return vec2(0.0);
  float N = 1.0 / (768.0 * sqrt(5.0 * 3.14159265 / 3.0));
  float rad = N * exp(-r * 0.25);
  float angFactor = 5.0 * p.z * p.z - r * r; // (5z²−r²)
  return vec2(rad * p.x * angFactor, rad * p.y * angFactor);
}

// ── Dispatch: Re part only ────────────────────────────────────────────────────
float psi0(vec3 p) {
  float r = length(p);
  if      (u_state == 0) return psi_1s(r);
  else if (u_state == 1) return psi_2s(r);
  else if (u_state == 2) return psi_2p0(r, p.z);
  else if (u_state == 3) return psi_2p1(p).x;
  else if (u_state == 4) return psi_3d0(r, p.z);
  else if (u_state == 5) return psi_3d1(p).x;
  else if (u_state == 6) return psi_3d2(p).x;
  else if (u_state == 7) return psi_4f0(r, p.z);
  else                   return psi_4f1(p).x;
}

// ── Dispatch: full complex ψ₀(r) = vec2(Re, Im) ──────────────────────────────
vec2 psi0Complex(vec3 p) {
  float r = length(p);
  if      (u_state == 0) return vec2(psi_1s(r), 0.0);
  else if (u_state == 1) return vec2(psi_2s(r), 0.0);
  else if (u_state == 2) return vec2(psi_2p0(r, p.z), 0.0);
  else if (u_state == 3) return psi_2p1(p);
  else if (u_state == 4) return vec2(psi_3d0(r, p.z), 0.0);
  else if (u_state == 5) return psi_3d1(p);
  else if (u_state == 6) return psi_3d2(p);
  else if (u_state == 7) return vec2(psi_4f0(r, p.z), 0.0);
  else                   return psi_4f1(p);
}
