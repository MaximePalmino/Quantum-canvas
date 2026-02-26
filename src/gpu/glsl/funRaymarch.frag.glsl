// ─────────────────────────────────────────────────────────────────────────────
// funRaymarch.frag.glsl
//
// Audio-reactive hydrogen orbital cloud.
//
// AUDIO MAPPING:
//   u_audioBass     [0,1]  → Rabi morph angle + cloud scale
//   u_audioMid      [0,1]  → hue rotation speed
//   u_audioTreble   [0,1]  → sigma (density) + brightness bloom
//   u_beatImpulse   [0,1]  → size flash + hue jump + lightness pop
//   u_mouseXY       vec2   → cloud tilt
//   u_time          float  → simulation time (a.u.)
//   u_state         int    → base orbital 0–8
//
// COLOR SETTINGS:
//   u_hueOffset     [0,360) → accumulated drift from mid energy
//   u_hueMin        [0,360) → lower bound of hue window
//   u_hueRange      [0,360] → width of hue window (full 360 = all colors)
//   u_satBase       [0,1]   → base saturation
//   u_satBoost      [0,1]   → extra saturation on treble/beat
//   u_lightnessBase [0,1]   → base lightness
//   u_lightnessBump [0,1]   → beat lightness pop
// ─────────────────────────────────────────────────────────────────────────────

precision highp float;

varying vec3 v_rayOrigin;
varying vec3 v_rayDir;

uniform float u_halfL;
uniform int   u_steps;
uniform float u_time;
uniform int   u_state;

// Audio (pre-smoothed, pre-scaled by sensitivity in JS)
uniform float u_audioBass;
uniform float u_audioMid;
uniform float u_audioTreble;
uniform float u_beatImpulse;

// Interaction
uniform vec2  u_mouseXY;
uniform float u_spinAngle;  // continuous Y-axis spin, radians (accumulated in JS)

// Base render params
uniform float u_sigma;
uniform float u_brightness;
uniform float u_gamma;

// Color — audio reactivity
uniform float u_hueOffset;     // [0,360) accumulated mid drift
uniform float u_lightnessBump; // [0,1]   beat pop, also used for beat lightness

// Color — user settings
uniform float u_hueMin;        // [0,360) start of hue window
uniform float u_hueRange;      // [0,360] width of hue window
uniform float u_satBase;       // [0,1]   base saturation
uniform float u_satBoost;      // [0,1]   extra sat on treble+beat
uniform float u_lightnessBase; // [0,1]   base lightness

// Beat distortion — radial shockwave
uniform float u_distort;       // [0,1] amplitude, decays after each beat

// ── HSL helper ────────────────────────────────────────────────────────────────
vec3 hsl2rgb(float h, float s, float l) {
  h = mod(h, 360.0);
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

// ── Orbital functions ─────────────────────────────────────────────────────────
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
  return (1.0 / (81.0 * sqrt(18.8495559))) * r * r * exp(-r / 3.0) * (3.0 * c * c - 1.0);
}
float psi_4f0(float r, float z) {
  float c = (r > 1e-7) ? (z / r) : 0.0;
  return (1.0 / (768.0 * sqrt(3.14159265))) * r * r * r * exp(-r * 0.25) * (5.0 * c * c * c - 3.0 * c);
}
vec2 psi_2p1(vec3 p) {
  float r = length(p);
  if (r < 1e-7) return vec2(0.0);
  float N = 1.0 / (8.0 * sqrt(3.14159265));
  float rad = N * exp(-r * 0.5);
  return vec2(rad * p.x, rad * p.y);
}
vec2 psi_3d1(vec3 p) {
  float r = length(p);
  if (r < 1e-7) return vec2(0.0);
  float N = 1.0 / (81.0 * sqrt(6.28318530));
  float rad = N * exp(-r / 3.0);
  return vec2(rad * p.x * p.z, rad * p.y * p.z);
}
vec2 psi_3d2(vec3 p) {
  float r = length(p);
  if (r < 1e-7) return vec2(0.0);
  float N = 1.0 / (162.0 * sqrt(3.14159265));
  float rad = N * exp(-r / 3.0);
  return vec2(rad * (p.x * p.x - p.y * p.y), rad * 2.0 * p.x * p.y);
}
vec2 psi_4f1(vec3 p) {
  float r = length(p);
  if (r < 1e-7) return vec2(0.0);
  float N = 1.0 / (768.0 * sqrt(5.0 * 3.14159265 / 3.0));
  float rad = N * exp(-r * 0.25);
  float ang = 5.0 * p.z * p.z - r * r;
  return vec2(rad * p.x * ang, rad * p.y * ang);
}

// ── Current-state complex ψ₀ ──────────────────────────────────────────────────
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

// ── Target orbital for Rabi morph ─────────────────────────────────────────────
vec2 psiNext(vec3 p) {
  if      (u_state == 0) return psi_2p1(p);
  else if (u_state == 1) return psi_3d1(p);
  else if (u_state == 2) return psi_2p1(p);
  else if (u_state == 3) return psi_3d2(p);
  else if (u_state == 4) return psi_4f1(p);
  else if (u_state == 5) return psi_4f1(p);
  else if (u_state == 6) return psi_4f1(p);
  else if (u_state == 7) return psi_3d1(p);
  else                   return psi_3d2(p);
}

// ── Energy eigenvalue ─────────────────────────────────────────────────────────
float stateEnergy() {
  if      (u_state == 0) return -0.5;
  else if (u_state <= 3) return -0.125;
  else if (u_state <= 6) return -0.05555556;
  else                   return -0.03125;
}

// ── Ray-AABB ──────────────────────────────────────────────────────────────────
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

// ── Rotation matrices ─────────────────────────────────────────────────────────
mat3 rotY(float a) {
  float c = cos(a), s = sin(a);
  return mat3(c,0,s, 0,1,0, -s,0,c);
}
mat3 rotX(float a) {
  float c = cos(a), s = sin(a);
  return mat3(1,0,0, 0,c,-s, 0,s,c);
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

  // ── Beat-driven radial scale ───────────────────────────────────────────────
  float radiusScale = 1.0
    - u_beatImpulse * 0.38
    - u_audioBass   * 0.18;
  radiusScale = max(radiusScale, 0.40);

  // ── Rabi morph angle (bass → θ) ───────────────────────────────────────────
  float theta = u_audioBass * 1.5707963;
  theta += sin(u_time * 0.25) * 0.12;
  theta  = clamp(theta, 0.0, 1.5707963);
  float sinT = sin(theta);
  float cosT = cos(theta);

  // ── Larmor phase ──────────────────────────────────────────────────────────
  float En   = stateEnergy();
  float cosE = cos(En * u_time);
  float sinE = sin(En * u_time);

  // ── Mouse tilt + continuous spin ─────────────────────────────────────────
  // Spin rotates around Y; mouse tilt adds pitch/yaw on top.
  mat3 tiltMat = rotX(u_mouseXY.y * 0.90) * rotY(u_mouseXY.x * 1.30 + u_spinAngle);

  // ── Audio-driven hue speed ────────────────────────────────────────────────
  float hueSpeed = 10.0 + u_audioMid * 110.0;
  float hueBase  = mod(u_time * hueSpeed, 360.0);
  float hueJump  = u_beatImpulse * 90.0;

  // ── Sigma / brightness ────────────────────────────────────────────────────
  float sigmaFun      = u_sigma      * (1.0 + u_audioTreble * 4.0 + u_beatImpulse * 3.0);
  float brightnessFun = u_brightness * (1.0 + u_audioTreble * 1.5 + u_beatImpulse * 2.5);

  // ── Raymarching ───────────────────────────────────────────────────────────
  float stepSize = (tFar - tNear) / float(u_steps);
  vec3  accum    = vec3(0.0);
  float transmit = 1.0;

  for (int i = 0; i < 128; i++) {
    if (i >= u_steps) break;

    float t = tNear + (float(i) + 0.5) * stepSize;
    vec3  p = ro + rd * t;
    if (any(greaterThan(abs(p), vec3(u_halfL)))) continue;

    vec3 ps = tiltMat * (p / radiusScale);

    // ── Beat distortion — radial shockwave ───────────────────────────────────
    // A sine-ring expands outward from origin as u_distort decays 1→0.
    // The ring radius grows with (1 - u_distort) so it starts at center
    // and sweeps to ~halfL as u_distort → 0.
    if (u_distort > 0.001) {
      float r3   = length(ps);
      float ring = u_halfL * (1.0 - u_distort);          // expanding ring radius
      float dist = r3 - ring;                             // signed dist from ring
      float env  = exp(-dist * dist * 0.08);              // Gaussian envelope
      float wave = sin(dist * 1.4) * env * u_distort * 4.5; // ripple amplitude
      if (r3 > 0.001) ps += normalize(ps) * wave;
    }

    // Rabi superposition
    vec2 psi0 = psiComplex0(ps);
    vec2 psiN = psiNext(ps);
    float re0 = cosT * psi0.x - sinT * psiN.y;
    float im0 = cosT * psi0.y + sinT * psiN.x;

    // Larmor time rotation
    float reVal = re0 * cosE + im0 * sinE;
    float imVal = im0 * cosE - re0 * sinE;

    float dens  = reVal * reVal + imVal * imVal;
    float phase = atan(imVal, reVal);

    // ── Color: phase wheel mapped into user hue window ─────────────────────
    // phase in [-π, π] → normalised [0,1] → scaled to hue window
    float phaseNorm = (phase / 3.14159265 + 1.0) * 0.5;  // [0,1]
    float hue = mod(
      u_hueMin + phaseNorm * u_hueRange   // map to window
      + hueBase + hueJump + u_hueOffset,  // audio drift
      360.0
    );

    // Lightness: base + treble bloom + beat pop
    float lightness = clamp(
      u_lightnessBase
      + u_audioTreble * 0.12
      + u_beatImpulse * 0.14
      + u_lightnessBump * 0.12,
      0.0, 0.85
    );

    // Saturation: base + treble/beat boost
    float saturation = clamp(
      u_satBase + (u_audioTreble * 0.4 + u_beatImpulse * 0.3) * u_satBoost,
      0.0, 1.0
    );

    float bright = pow(dens, u_gamma * 0.45) * brightnessFun;
    bright = clamp(bright, 0.0, 1.0);

    vec3 sColor = hsl2rgb(hue, saturation, lightness) * bright;

    float alpha = 1.0 - exp(-sigmaFun * dens * stepSize);
    accum    += transmit * alpha * sColor;
    transmit *= (1.0 - alpha);

    if (transmit < 0.01) break;
  }

  gl_FragColor = vec4(accum, 1.0 - transmit);
}
