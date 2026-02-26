// ─────────────────────────────────────────────────────────────────────────────
// analyticalRaymarch.frag.glsl
//
// WebGL fallback volume renderer.  Raymarches through [-L/2, +L/2]³,
// evaluates the analytical hydrogen wavefunction, and composites with
// front-to-back alpha blending.
//
// State index (u_state):
//   0 = 1s        n=1 l=0 m=0   real
//   1 = 2s        n=2 l=0 m=0   real
//   2 = 2p₀       n=2 l=1 m=0   real  (dumbbell along z)
//   3 = 2p±1      n=2 l=1 m=+1  complex (donut — angular momentum ±ℏ)
//   4 = 3d₀       n=3 l=2 m=0   real  (3dz²)
//   5 = 3d±1      n=3 l=2 m=+1  complex
//   6 = 3d±2      n=3 l=2 m=+2  complex (equatorial ring)
//   7 = 4f₀       n=4 l=3 m=0   real  (4fz³)
//   8 = 4f±1      n=4 l=3 m=+1  complex
//
// Time evolution:
//   ψ(r,t) = ψ₀(r) · e^{−iEₙt}
//   where ψ₀(r) = Re(ψ₀) + i·Im(ψ₀) — complex even at t=0 for m≠0 states.
//
//   |ψ(r,t)|² = |ψ₀(r)|² — exactly static for all pure eigenstates.
//   The phase winds as: arg(ψ) = m·φ − Eₙ·t (for m≠0 states the hue
//   already cycles in φ at t=0; the Larmor term uniformly adds −Eₙ·t).
//
// Laser coupling (Rabi model):
//   When laser ON, the wavefunction becomes a superposition:
//   ψ ≈ cos(θ)·ψ_current(r,t) + i·sin(θ)·ψ_next(r,t)
//   where θ = Rabi excitation angle, ψ_next is the laser-coupled partner.
//
// Color modes (u_colorScheme):
//   0 = domain      — hue = phase angle of ψ.  +Re→blue, −Re→red,
//                     +Im→teal, −Im→orange.
//   1 = custom      — user 4-stop colors for ±Re, ±Im lobes
//   2 = spectral    — hue matches dominant emission wavelength
//   3 = density     — monochrome, brightness ∝ |ψ|²  (no phase)
//   4 = phase-wheel — smooth HSL wheel (standard complex-analysis convention)
// ─────────────────────────────────────────────────────────────────────────────

precision highp float;

varying vec3 v_rayOrigin;
varying vec3 v_rayDir;

// ── Scene uniforms ────────────────────────────────────────────────────────────
uniform float u_halfL;       // L/2 in Bohr = 20.0
uniform float u_sigma;       // absorption coefficient (10–200)
uniform int   u_steps;       // raymarch steps (128)
uniform float u_time;        // accumulated sim time (a.u.)
uniform int   u_state;       // orbital index 0=1s … 8=4f±1

// ── Color mode ────────────────────────────────────────────────────────────────
uniform int   u_colorScheme; // 0=domain 1=custom 2=spectral 3=density 4=phase-wheel

// Custom 4-stop colors (used when u_colorScheme == 1)
uniform vec3  u_colorPosReal; // +Re(ψ)
uniform vec3  u_colorNegReal; // -Re(ψ)
uniform vec3  u_colorPosImag; // +Im(ψ)
uniform vec3  u_colorNegImag; // -Im(ψ)

// Spectral hue per state (used when u_colorScheme == 2)
uniform float u_spectralHue; // hue degrees

// ── Post-processing uniforms ──────────────────────────────────────────────────
uniform float u_brightness;  // 0.1 – 3.0
uniform float u_contrast;    // 0.5 – 3.0
uniform float u_gamma;       // 0.1 – 2.0  (density exponent)

// ── Visualization mode ────────────────────────────────────────────────────────
uniform int   u_vizMode;     // 0 = 3D volume, 1 = 2D XY slice

// ── HSL helpers ───────────────────────────────────────────────────────────────
vec3 hsl2rgb(float h, float s, float l) {
  float c = (1.0 - abs(2.0 * l - 1.0)) * s;
  float x = c * (1.0 - abs(mod(h / 60.0, 2.0) - 1.0));
  float m = l - c * 0.5;
  vec3 rgb;
  if      (h < 60.0)  rgb = vec3(c, x, 0.0);
  else if (h < 120.0) rgb = vec3(x, c, 0.0);
  else if (h < 180.0) rgb = vec3(0.0, c, x);
  else if (h < 240.0) rgb = vec3(0.0, x, c);
  else if (h < 300.0) rgb = vec3(x, 0.0, c);
  else                rgb = vec3(c, 0.0, x);
  return rgb + m;
}

// ── m=0 real tesseral orbital functions ──────────────────────────────────────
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

// ── Complex (m≠0) orbital functions — return vec2(Re, Im) ────────────────────
//
// All derivations: ψ_{n,l,m}(r) = R_{nl}(r) · Y_l^m(θ,φ)
// The Cartesian simplifications are documented in analyticalOrbitals.glsl.

// 2p±1: Re=(1/8√π)·e^{-r/2}·x,  Im=(1/8√π)·e^{-r/2}·y
vec2 psi_2p1(vec3 p) {
  float r = length(p);
  if (r < 1e-7) return vec2(0.0);
  float N = 1.0 / (8.0 * sqrt(3.14159265));
  float rad = N * exp(-r * 0.5);
  return vec2(rad * p.x, rad * p.y);
}

// 3d±1: Re=(1/81√(2π))·e^{-r/3}·xz,  Im=(1/81√(2π))·e^{-r/3}·yz
vec2 psi_3d1(vec3 p) {
  float r = length(p);
  if (r < 1e-7) return vec2(0.0);
  float N = 1.0 / (81.0 * sqrt(6.28318530));
  float rad = N * exp(-r / 3.0);
  return vec2(rad * p.x * p.z, rad * p.y * p.z);
}

// 3d±2: Re=(1/162√π)·e^{-r/3}·(x²−y²),  Im=(1/162√π)·e^{-r/3}·2xy
vec2 psi_3d2(vec3 p) {
  float r = length(p);
  if (r < 1e-7) return vec2(0.0);
  float N = 1.0 / (162.0 * sqrt(3.14159265));
  float rad = N * exp(-r / 3.0);
  return vec2(rad * (p.x * p.x - p.y * p.y), rad * 2.0 * p.x * p.y);
}

// 4f±1: Re=(N)·e^{-r/4}·x·(5z²−r²),  Im=(N)·e^{-r/4}·y·(5z²−r²)
//   N = 1/(768·√(5π/3))
vec2 psi_4f1(vec3 p) {
  float r = length(p);
  if (r < 1e-7) return vec2(0.0);
  float N = 1.0 / (768.0 * sqrt(5.0 * 3.14159265 / 3.0));
  float rad = N * exp(-r * 0.25);
  float ang = 5.0 * p.z * p.z - r * r;
  return vec2(rad * p.x * ang, rad * p.y * ang);
}

// ── ψ₀(r) — full complex wavefunction at t=0 ─────────────────────────────────
// Returns vec2(Re, Im).
// For m=0 states Im=0 at t=0 (pure real tesseral harmonic).
// For m≠0 states Im≠0 at t=0 (inherently complex spherical harmonic).
vec2 psiComplex0(vec3 p) {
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

// ── Color selection ───────────────────────────────────────────────────────────
vec3 getColor(float val, float phase) {
  float absVal = abs(val);
  float bright = pow(absVal, u_gamma);   // density gamma

  // ── 0: Domain coloring ────────────────────────────────────────────────────
  if (u_colorScheme == 0) {
    float t   = (phase / 3.14159265 + 1.0) * 0.5;
    float hue = mod(210.0 + t * 360.0, 360.0);
    return hsl2rgb(hue, 1.0, 0.55) * bright;
  }

  // ── 1: Custom 4-stop ──────────────────────────────────────────────────────
  if (u_colorScheme == 1) {
    float p = phase / 3.14159265; // [-1, 1]
    vec3 col;
    if (p >= 0.0 && p < 0.5) {
      col = mix(u_colorPosReal, u_colorPosImag, p * 2.0);
    } else if (p >= 0.5) {
      col = mix(u_colorPosImag, u_colorNegReal, (p - 0.5) * 2.0);
    } else if (p >= -0.5) {
      col = mix(u_colorNegImag, u_colorPosReal, (p + 0.5) * 2.0);
    } else {
      col = mix(u_colorNegReal, u_colorNegImag, (p + 1.0) * 2.0);
    }
    return col * bright;
  }

  // ── 2: Spectral ───────────────────────────────────────────────────────────
  if (u_colorScheme == 2) {
    float hue = (val >= 0.0) ? u_spectralHue : mod(u_spectralHue + 180.0, 360.0);
    return hsl2rgb(hue, 1.0, 0.5) * bright;
  }

  // ── 3: Density ────────────────────────────────────────────────────────────
  if (u_colorScheme == 3) {
    return mix(vec3(0.03, 0.07, 0.20), vec3(0.95, 0.97, 1.0), bright);
  }

  // ── 4: Phase-wheel ────────────────────────────────────────────────────────
  {
    float hue = mod(phase / 3.14159265 * 180.0 + 360.0, 360.0);
    return hsl2rgb(hue, 1.0, 0.5) * bright;
  }
}

// ── Post-processing ───────────────────────────────────────────────────────────
vec3 postProcess(vec3 col) {
  col = clamp((col - 0.5) * u_contrast + 0.5, 0.0, 1.0);
  col = clamp(col * u_brightness, 0.0, 1.0);
  return col;
}

// ── Ray-AABB intersection ─────────────────────────────────────────────────────
bool rayBox(vec3 ro, vec3 rd, float halfL, out float tNear, out float tFar) {
  vec3 inv  = 1.0 / rd;
  vec3 t0   = (-halfL - ro) * inv;
  vec3 t1   = ( halfL - ro) * inv;
  vec3 tMin = min(t0, t1);
  vec3 tMax = max(t0, t1);
  tNear = max(max(tMin.x, tMin.y), tMin.z);
  tFar  = min(min(tMax.x, tMax.y), tMax.z);
  return tFar > tNear && tFar > 0.0;
}

// ── Energy eigenvalue Eₙ = −1/(2n²) Hartree ──────────────────────────────────
float stateEnergy() {
  // n=1: states 0
  if      (u_state == 0) return -0.5;          // 1s   n=1
  // n=2: states 1,2,3
  else if (u_state <= 3) return -0.125;         // 2s,2p₀,2p±1  n=2
  // n=3: states 4,5,6
  else if (u_state <= 6) return -0.05555556;    // 3d₀,3d±1,3d±2  n=3
  // n=4: states 7,8
  else                   return -0.03125;        // 4f₀,4f±1  n=4
}

// ── Additional uniforms for time evolution ────────────────────────────────────
uniform int   u_laserEnabled;       // 1 = laser is on
uniform float u_laserAmplitude;     // E₀ (0..0.1 a.u.)
uniform float u_laserOmega;         // laser angular frequency (a.u.)
uniform float u_omegaRes;           // resonant frequency for current→next transition
uniform int   u_laserPolarization;  // 0 = linear (z), 1 = circular (x+iy)

// ── Next-orbital functions for superposition animation ────────────────────────
// When the laser drives a transition, ψ ≈ cos(θ)·ψ_current + i·sin(θ)·ψ_next
// These return the full complex next-state wavefunction vec2(Re, Im).
//
// Transition table (electric-dipole selection rules: Δl=±1, Δm=0,±1):
//   1s   (l=0,m=0)  → 2p₀ (l=1,m=0)  linear / 2p±1 (l=1,m=+1) circular
//   2s   (l=0,m=0)  → 3d₀ (l=2,m=0) [2-photon shortcut for viz] / 3d±1 circular
//   2p₀  (l=1,m=0)  → 1s  (l=0,m=0)  linear / 3d₀ (l=2,m=0) also allowed
//   2p±1 (l=1,m=±1) → 3d±1 (l=2,m=±1)  or  3d±2 (Δm=+1) for circ
//   3d₀  (l=2,m=0)  → 4f₀  linear / 4f±1 circular
//   3d±1 (l=2,m=±1) → 4f±1
//   3d±2 (l=2,m=±2) → 4f±1 (Δm=−1) for circ  [approximate — |Δm|=1 rule]
//   4f₀  (l=3,m=0)  → 3d₀  (downward transition)
//   4f±1 (l=3,m=±1) → 3d±1 (downward)

vec2 psiNext_linear(vec3 p) {
  float r = length(p);
  // Linear polarization → Δm = 0
  if      (u_state == 0) return vec2(psi_2p0(r, p.z), 0.0);   // 1s → 2p₀
  else if (u_state == 1) return vec2(psi_3d0(r, p.z), 0.0);   // 2s → 3d₀
  else if (u_state == 2) return vec2(psi_1s(r), 0.0);          // 2p₀ → 1s
  else if (u_state == 3) return psi_3d1(p);                    // 2p±1 → 3d±1
  else if (u_state == 4) return vec2(psi_4f0(r, p.z), 0.0);   // 3d₀ → 4f₀
  else if (u_state == 5) return psi_4f1(p);                    // 3d±1 → 4f±1
  else if (u_state == 6) return psi_3d1(p);                    // 3d±2 → 3d±1 (Δl=0 approx)
  else if (u_state == 7) return vec2(psi_3d0(r, p.z), 0.0);   // 4f₀ → 3d₀
  else                   return psi_3d1(p);                    // 4f±1 → 3d±1
}

vec2 psiNext_circular(vec3 p) {
  // Circular polarization → Δm = +1
  float r = length(p);
  if      (u_state == 0) return psi_2p1(p);    // 1s → 2p±1
  else if (u_state == 1) return psi_3d1(p);    // 2s → 3d±1
  else if (u_state == 2) return psi_2p1(p);    // 2p₀ → 2p±1 (Δl=0,Δm=1 approx)
  else if (u_state == 3) return psi_3d2(p);    // 2p±1 → 3d±2
  else if (u_state == 4) return psi_4f1(p);    // 3d₀ → 4f±1
  else if (u_state == 5) return psi_4f1(p);    // 3d±1 → 4f±1 (same m, Δl=+1)
  else if (u_state == 6) return psi_4f1(p);    // 3d±2 → 4f±1 (Δm=−1 → m changes)
  else if (u_state == 7) return psi_3d1(p);    // 4f₀ → 3d±1
  else                   return psi_3d2(p);    // 4f±1 → 3d±2
}

// ── Main ──────────────────────────────────────────────────────────────────────
void main() {
  vec3 rd = normalize(v_rayDir);
  vec3 ro = v_rayOrigin;

  float tNear, tFar;
  if (!rayBox(ro, rd, u_halfL, tNear, tFar)) {
    gl_FragColor = vec4(0.0);
    return;
  }
  tNear = max(tNear, 0.0);

  // ── Superposition mixing angle (Lorentzian Rabi model) ───────────────────
  //
  // Laser OFF: theta = 0.  ψ is a pure eigenstate.  |ψ|² is completely static.
  // Laser ON:
  //   P_excited = (Ω₀/Ω_R)² · sin²(Ω_R·t/2)
  //   Ω₀ = E₀·|d₁₂| (bare Rabi frequency), Ω_R = √(Ω₀²+δ²)
  //   Lorentzian L(δ) = γ²/(δ²+γ²),  γ = Ω₀/2
  float rabi0     = u_laserAmplitude * 60.0;
  float delta     = u_laserOmega - u_omegaRes;
  float halfwidth = rabi0 * 0.5;
  float lorentzian = (halfwidth * halfwidth) / (delta * delta + halfwidth * halfwidth + 1e-12);
  float rabiPhase  = rabi0 * u_time * 0.5;
  float pExcited   = lorentzian * sin(rabiPhase) * sin(rabiPhase);
  float thetaLaser = sqrt(max(pExcited, 0.0)) * 1.5707963;
  float theta = thetaLaser * float(u_laserEnabled);
  float sinT = sin(theta);
  float cosT = cos(theta);

  // ── Eigenstate Larmor phase: ψ(r,t) = ψ₀(r)·e^{−iEₙt} ──────────────────
  //
  // For ALL states (m=0 or m≠0):
  //   ψ₀(r) = re0 + i·im0  (re0 from tesseral formula; im0≠0 only for m≠0)
  //
  //   ψ(r,t) = (re0+i·im0) · (cosE − i·sinE)
  //          = (re0·cosE + im0·sinE) + i·(im0·cosE − re0·sinE)
  //
  // where cosE = cos(Eₙ·t), sinE = sin(Eₙ·t).
  // |ψ|² = re0²+im0² — completely static.
  // Phase arg(ψ) = m·φ − |Eₙ|·t (for m≠0: pre-existing φ-wind plus Larmor drift).
  float En     = stateEnergy();
  float phaseE = En * u_time;
  float cosE   = cos(phaseE);
  float sinE   = sin(phaseE);

  // ── 2D Slice mode ─────────────────────────────────────────────────────────
  if (u_vizMode == 1) {
    if (abs(rd.z) < 1e-5) {
      gl_FragColor = vec4(0.0);
      return;
    }
    float tSlice = (0.0 - ro.z) / rd.z;
    if (tSlice < 0.0 || tSlice < tNear || tSlice > tFar) {
      gl_FragColor = vec4(0.0);
      return;
    }
    vec3 p = ro + rd * tSlice;
    if (any(greaterThan(abs(p.xy), vec2(u_halfL)))) {
      gl_FragColor = vec4(0.0);
      return;
    }

    // Build complex superposition (re0+i·im0) from Rabi model
    vec2 psi0 = psiComplex0(p);  // (Re(ψ₀), Im(ψ₀))
    float re0, im0;
    if (u_laserPolarization == 0) {
      vec2 psiN = psiNext_linear(p);
      re0 = cosT * psi0.x - sinT * psiN.y; // real part: cosT·Re(cur) − sinT·Im(next) [i·psiNext → i(Re+iIm) = iRe−Im]
      im0 = cosT * psi0.y + sinT * psiN.x; // imag part: cosT·Im(cur) + sinT·Re(next)
    } else {
      float azPhase = u_laserOmega * u_time;
      vec2  psiN    = psiNext_circular(p);
      float cosPh   = cos(azPhase);
      float sinPh   = sin(azPhase);
      // Rotating-frame next: (Re+iIm)·e^{iΩt} = (Re·cosPh−Im·sinPh) + i(Im·cosPh+Re·sinPh)
      vec2 psiNrot = vec2(psiN.x * cosPh - psiN.y * sinPh,
                          psiN.y * cosPh + psiN.x * sinPh);
      re0 = cosT * psi0.x - sinT * psiNrot.y;
      im0 = cosT * psi0.y + sinT * psiNrot.x;
    }

    // Apply Larmor phase rotation
    float reVal = re0 * cosE + im0 * sinE;
    float imVal = im0 * cosE - re0 * sinE;

    float dens  = reVal * reVal + imVal * imVal;
    float phase = atan(imVal, reVal);
    // Amplitude: |ψ| always positive (no flicker), sign tracks lobe polarity from t=0 Re
    float val2d = (psi0.x >= 0.0 ? 1.0 : -1.0) * sqrt(dens);
    float bright2d = 1.0 - exp(-u_sigma * 4.0 * dens);
    vec3  col2d    = postProcess(getColor(val2d, phase) * bright2d / max(pow(abs(val2d), u_gamma), 0.001) * pow(abs(val2d), u_gamma));
    gl_FragColor = vec4(col2d, clamp(bright2d * 2.0, 0.0, 1.0));
    return;
  }

  // ── 3D Volume — front-to-back raymarching ─────────────────────────────────
  float stepSize     = (tFar - tNear) / float(u_steps);
  vec3  accumulated  = vec3(0.0);
  float transmittance = 1.0;

  for (int i = 0; i < 128; i++) {
    if (i >= u_steps) break;

    float t = tNear + (float(i) + 0.5) * stepSize;
    vec3  p = ro + rd * t;

    if (any(greaterThan(abs(p), vec3(u_halfL)))) continue;

    // Build complex ψ₀(r) = Re + i·Im (m≠0 states have Im≠0 at t=0)
    vec2 psi0 = psiComplex0(p);
    float re0, im0;
    if (u_laserPolarization == 0) {
      vec2 psiN = psiNext_linear(p);
      re0 = cosT * psi0.x - sinT * psiN.y;
      im0 = cosT * psi0.y + sinT * psiN.x;
    } else {
      float azPhase = u_laserOmega * u_time;
      vec2  psiN    = psiNext_circular(p);
      float cosPh   = cos(azPhase);
      float sinPh   = sin(azPhase);
      vec2 psiNrot = vec2(psiN.x * cosPh - psiN.y * sinPh,
                          psiN.y * cosPh + psiN.x * sinPh);
      re0 = cosT * psi0.x - sinT * psiNrot.y;
      im0 = cosT * psi0.y + sinT * psiNrot.x;
    }

    // Larmor phase rotation: (re0+i·im0)·e^{−iEₙt}
    float reVal = re0 * cosE + im0 * sinE;
    float imVal = im0 * cosE - re0 * sinE;

    // |ψ|² is static (phase rotation preserves density)
    float dens = reVal * reVal + imVal * imVal;

    // Phase angle for coloring
    float phase = atan(imVal, reVal);

    // val: amplitude |ψ| with sign from t=0 Re(ψ₀) for lobe polarity
    float val = (psi0.x >= 0.0 ? 1.0 : -1.0) * sqrt(dens);

    float alpha  = 1.0 - exp(-u_sigma * dens * stepSize);
    vec3  sColor = postProcess(getColor(val, phase));

    accumulated   += transmittance * alpha * sColor;
    transmittance *= (1.0 - alpha);

    if (transmittance < 0.01) break;
  }

  gl_FragColor = vec4(accumulated, 1.0 - transmittance);
}

