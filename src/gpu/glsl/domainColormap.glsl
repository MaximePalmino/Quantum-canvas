// ─────────────────────────────────────────────────────────────────────────────
// domainColormap.glsl — phase angle → RGB domain coloring
//
// Convention:
//   θ =  0    → DodgerBlue  (#1e90ff)  positive real
//   θ = ±π    → Red         (#ff2d2d)  negative real
//   θ = +π/2  → Teal        (#00ffcc)  +imaginary
//   θ = -π/2  → DarkOrange  (#ff8c00)  -imaginary
// ─────────────────────────────────────────────────────────────────────────────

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

// phase ∈ [-π, π], amplitude ∈ [0, 1]
vec3 domainColor(float phase, float amplitude) {
  float t   = (phase / 3.14159265 + 1.0) * 0.5;  // [0,1]
  float hue = mod(210.0 + t * 360.0, 360.0);
  float sat = 1.0;
  float lit = 0.55;
  vec3  col = hsl2rgb(hue, sat, lit);
  // Modulate brightness by amplitude (gamma-corrected for visibility of faint tails)
  float brightness = pow(amplitude, 0.4);
  return col * brightness;
}
