/**
 * Domain coloring: maps complex phase angle θ ∈ [-π, π] to an RGB color.
 *
 * Convention (standard quantum chemistry):
 *   θ =  0       → DodgerBlue  (#1e90ff)  positive real lobe
 *   θ = ±π       → Red         (#ff2d2d)  negative real lobe
 *   θ = +π/2     → Teal        (#00ffcc)  +imaginary
 *   θ = -π/2     → DarkOrange  (#ff8c00)  -imaginary
 *
 * Smooth HSL rotation: blue at 0°, cycling through teal, red, orange.
 */
export interface RGB { r: number; g: number; b: number }

export function domainColor(phase: number): RGB {
  // Map phase [-π, π] → hue [0, 360]
  // We anchor: phase=0 → hue=210 (blue), phase=±π → hue=0/360 (red)
  // Positive half: blue→teal→green (CCW), Negative half: blue→purple→red (CW)
  const t = (phase / Math.PI + 1) / 2; // [0, 1], 0.5 = phase=0 (blue)

  // Custom hue mapping: blue(210°) at center, wrapping around to red(0°) at edges
  let hue = (210 + t * 360) % 360;

  const s = 1.0;
  const l = 0.55;
  return hslToRgb(hue, s, l);
}

function hslToRgb(h: number, s: number, l: number): RGB {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0, g = 0, b = 0;
  if (h < 60)       { r=c; g=x; b=0; }
  else if (h < 120) { r=x; g=c; b=0; }
  else if (h < 180) { r=0; g=c; b=x; }
  else if (h < 240) { r=0; g=x; b=c; }
  else if (h < 300) { r=x; g=0; b=c; }
  else              { r=c; g=0; b=x; }
  return { r: r+m, g: g+m, b: b+m };
}

/** CSS hex string for a given phase */
export function domainColorHex(phase: number): string {
  const { r, g, b } = domainColor(phase);
  const toHex = (v: number) => Math.round(v * 255).toString(16).padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}
