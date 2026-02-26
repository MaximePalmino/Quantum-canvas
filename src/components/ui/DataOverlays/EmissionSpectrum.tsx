"use client";

/**
 * EmissionSpectrum.tsx
 *
 * Hydrogen emission spectrum (UV → near-IR) drawn on a canvas.
 *
 * What it shows:
 *  • All Lyman (UV), Balmer (visible), Paschen (near-IR) spectral lines as
 *    vertical spikes, colour-coded by wavelength.
 *  • Lines reachable FROM the current orbital state are highlighted brighter.
 *  • The cyan dashed cursor shows WHERE the current laser frequency sits on the
 *    spectrum — i.e. which photon energy you are injecting.
 *    When the cursor aligns with a spectral line you are at resonance and the
 *    electron will be driven between those levels.
 */

import { useEffect, useRef } from "react";
import { useLaserStore }      from "@/stores/laserStore";
import { useSimulationStore } from "@/stores/simulationStore";
import { HYDROGEN_TRANSITIONS } from "@/lib/constants";

const W   = 220;   // logical px (CSS)
const H   = 100;
const PAD = { top: 16, right: 6, bottom: 30, left: 6 };

// ── Spectrum lines ──────────────────────────────────────────────────────────
const R_H = 1.0974e7; // m⁻¹

function wavelengthNm(n1: number, n2: number): number {
  const inv = R_H * (1 / (n1 * n1) - 1 / (n2 * n2));
  return inv > 0 ? 1e9 / inv : 0;
}

function relativeIntensity(n1: number, n2: number): number {
  return 1 / (n2 * n2) / (n1 * n1 + 1);
}

function wlToRgb(wl: number): string {
  if (wl < 380) return "rgba(160,0,255,0.9)";
  if (wl < 440) return `rgb(${lerp(131, 0, (wl - 380) / 60)},0,255)`;
  if (wl < 490) return `rgb(0,${lerp(0, 255, (wl - 440) / 50)},255)`;
  if (wl < 510) return `rgb(0,255,${lerp(255, 0, (wl - 490) / 20)})`;
  if (wl < 580) return `rgb(${lerp(0, 255, (wl - 510) / 70)},255,0)`;
  if (wl < 645) return `rgb(255,${lerp(255, 0, (wl - 580) / 65)},0)`;
  if (wl < 700) return "rgb(255,0,0)";
  return "rgba(200,60,0,0.7)";
}

function lerp(a: number, b: number, t: number): number {
  return Math.round(a + (b - a) * Math.max(0, Math.min(1, t)));
}

interface SpecLine {
  wl:        number;
  intensity: number;
  label:     string;
  series:    "Lyman" | "Balmer" | "Paschen";
  n1:        number;
  n2:        number;
  omega:     number;
}

const LINES: SpecLine[] = [];

for (let n2 = 2; n2 <= 7; n2++) {
  const wl = wavelengthNm(1, n2);
  if (wl > 0) LINES.push({
    wl, intensity: relativeIntensity(1, n2),
    label: n2 === 2 ? "Lα" : n2 === 3 ? "Lβ" : n2 === 4 ? "Lγ" : `L${n2}`,
    series: "Lyman", n1: 1, n2,
    omega: HYDROGEN_TRANSITIONS.find(t => t.from === 1 && t.to === n2)?.omega ?? 0,
  });
}
for (let n2 = 3; n2 <= 8; n2++) {
  const wl = wavelengthNm(2, n2);
  if (wl > 0) LINES.push({
    wl, intensity: relativeIntensity(2, n2),
    label: n2 === 3 ? "Hα" : n2 === 4 ? "Hβ" : n2 === 5 ? "Hγ" : `H${n2-2}`,
    series: "Balmer", n1: 2, n2,
    omega: HYDROGEN_TRANSITIONS.find(t => t.from === 2 && t.to === n2)?.omega ?? 0,
  });
}
for (let n2 = 4; n2 <= 7; n2++) {
  const wl = wavelengthNm(3, n2);
  if (wl > 0) LINES.push({
    wl, intensity: relativeIntensity(3, n2),
    label: n2 === 4 ? "Pα" : n2 === 5 ? "Pβ" : "Pγ",
    series: "Paschen", n1: 3, n2,
    omega: HYDROGEN_TRANSITIONS.find(t => t.from === 3 && t.to === n2)?.omega ?? 0,
  });
}

const WL_MIN = 80;
const WL_MAX = 2200;

/** Map orbital state id → principal quantum number n */
const STATE_N: Record<string, number> = {
  "1s": 1,
  "2s": 2, "2p0": 2, "2p1": 2,
  "3d0": 3, "3d1": 3, "3d2": 3,
  "4f0": 4, "4f1": 4,
};

export default function EmissionSpectrum() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { omega, enabled } = useLaserStore();
  const { stateLabel }     = useSimulationStore();

  // Current laser wavelength: ω (a.u.) → E (Ha) → eV → nm
  const laserWl = omega > 0.001 ? (1240 / (omega * 27.2114)) : null;

  // Which n-level are we in right now?
  const currentN = STATE_N[stateLabel] ?? 1;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width  = W * dpr;
    canvas.height = H * dpr;
    ctx.scale(dpr, dpr);

    const innerW = W - PAD.left - PAD.right;
    const innerH = H - PAD.top  - PAD.bottom;

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = "rgba(2,4,8,0.0)";
    ctx.fillRect(0, 0, W, H);

    const toX = (wl: number) => PAD.left + ((wl - WL_MIN) / (WL_MAX - WL_MIN)) * innerW;
    const baseY = PAD.top + innerH;

    // ── Rainbow strip ────────────────────────────────────────────────────────
    const stripY = baseY + 5;
    const stripH = 5;
    for (let px = 0; px < innerW; px++) {
      const wl = WL_MIN + (px / innerW) * (WL_MAX - WL_MIN);
      ctx.fillStyle = wlToRgb(wl);
      ctx.globalAlpha = 0.30;
      ctx.fillRect(PAD.left + px, stripY, 1, stripH);
    }
    ctx.globalAlpha = 1;

    // ── Baseline ─────────────────────────────────────────────────────────────
    ctx.strokeStyle = "rgba(255,255,255,0.07)";
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(PAD.left, baseY);
    ctx.lineTo(PAD.left + innerW, baseY);
    ctx.stroke();

    // ── Region labels (UV / Vis / IR) ────────────────────────────────────────
    const regions = [
      { label: "UV",  wl1: 80,  wl2: 400,  color: "rgba(180,100,255,0.45)" },
      { label: "Vis", wl1: 400, wl2: 700,  color: "rgba(255,255,255,0.30)" },
      { label: "IR",  wl1: 700, wl2: 2200, color: "rgba(255,80,0,0.40)" },
    ];
    regions.forEach(({ label, wl1, wl2, color }) => {
      ctx.fillStyle = color;
      ctx.font = "6px monospace";
      ctx.textAlign = "center";
      ctx.fillText(label, (toX(wl1) + toX(wl2)) / 2, baseY + 17);
    });

    // ── Spectral lines ────────────────────────────────────────────────────────
    const maxI = Math.max(...LINES.map(l => l.intensity));
    LINES.forEach((line) => {
      const x = toX(line.wl);
      if (x < PAD.left || x > PAD.left + innerW) return;

      // Is this line accessible from the current state?
      const reachable = line.n1 === currentN || line.n2 === currentN;
      const heightFrac = line.intensity / maxI;
      const lineH = heightFrac * innerH * (reachable ? 1.0 : 0.45);
      const color  = wlToRgb(line.wl);

      // Is the laser cursor within 1.5% of this line's omega? → resonance glow
      const onResonance = enabled && line.omega > 0
        && Math.abs(omega - line.omega) / line.omega < 0.015;

      ctx.globalAlpha = reachable ? 1.0 : 0.30;
      ctx.shadowColor = onResonance ? "#ffffff" : color;
      ctx.shadowBlur  = onResonance ? 18 : (reachable ? (line.series === "Balmer" ? 8 : 5) : 2);
      ctx.strokeStyle = onResonance ? "#ffffff" : color;
      ctx.lineWidth   = onResonance ? 2.5 : (reachable ? (line.series === "Balmer" ? 1.5 : 1.2) : 0.7);
      ctx.beginPath();
      ctx.moveTo(x, baseY);
      ctx.lineTo(x, baseY - lineH * (onResonance ? 1.15 : 1.0));
      ctx.stroke();

      // Second glow pass for resonant lines to intensify the bloom
      if (onResonance) {
        ctx.globalAlpha = 0.35;
        ctx.shadowBlur  = 30;
        ctx.lineWidth   = 6;
        ctx.beginPath();
        ctx.moveTo(x, baseY);
        ctx.lineTo(x, baseY - lineH * 1.15);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      ctx.shadowBlur  = 0;
      ctx.globalAlpha = 1;

      // Label tall reachable lines (always label resonant ones)
      if ((reachable && heightFrac > 0.20) || onResonance) {
        ctx.fillStyle = onResonance ? "#ffffff" : color;
        ctx.font = onResonance ? "bold 7px monospace" : "6.5px monospace";
        ctx.textAlign = "center";
        ctx.fillText(line.label, x, baseY - lineH * (onResonance ? 1.15 : 1.0) - 3);
      }
    });

    // ── Laser cursor ──────────────────────────────────────────────────────────
    if (laserWl !== null && laserWl > WL_MIN && laserWl < WL_MAX) {
      const lx = toX(laserWl);
      const glowing = enabled;

      ctx.setLineDash([3, 2]);
      ctx.strokeStyle = glowing ? "#00ffcc" : "rgba(0,255,204,0.40)";
      ctx.lineWidth   = glowing ? 1.2 : 0.8;
      ctx.shadowColor = "#00ffcc";
      ctx.shadowBlur  = glowing ? 10 : 3;
      ctx.beginPath();
      ctx.moveTo(lx, PAD.top);
      ctx.lineTo(lx, stripY + stripH);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.shadowBlur = 0;

      // Wavelength label above cursor
      ctx.fillStyle = glowing ? "#00ffcc" : "rgba(0,255,204,0.60)";
      ctx.font = "6.5px monospace";
      ctx.textAlign = lx > W * 0.70 ? "right" : "left";
      const labelX = lx + (lx > W * 0.70 ? -3 : 3);
      ctx.fillText(`${laserWl.toFixed(0)} nm`, labelX, PAD.top + 9);
    }

    // ── nm axis ticks ─────────────────────────────────────────────────────────
    [121, 410, 486, 656, 1875].forEach((wl) => {
      const x = toX(wl);
      if (x < PAD.left + 4 || x > PAD.left + innerW - 4) return;
      ctx.strokeStyle = "rgba(255,255,255,0.10)";
      ctx.lineWidth   = 0.5;
      ctx.beginPath();
      ctx.moveTo(x, baseY);
      ctx.lineTo(x, baseY + 3);
      ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.22)";
      ctx.font = "5.5px monospace";
      ctx.textAlign = "center";
      ctx.fillText(`${wl}`, x, baseY + 11);
    });

  }, [omega, enabled, laserWl, currentN, stateLabel]);

  return (
    <div className="flex flex-col gap-1.5">
      {/* Header row */}
      <div className="flex items-baseline justify-between">
        <p className="text-[9px] uppercase tracking-widest font-mono"
           style={{ color: "rgba(255,255,255,0.30)" }}>
          Emission spectrum
        </p>
        <p className="text-[8px] font-mono" style={{ color: "rgba(255,255,255,0.20)" }}>
          bright = from {stateLabel}
        </p>
      </div>

      <canvas
        ref={canvasRef}
        style={{
          width:  `${W}px`,
          height: `${H}px`,
          borderRadius: "6px",
          border: "1px solid rgba(255,255,255,0.06)",
          display: "block",
        }}
      />

      {/* Legend */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex items-center gap-1">
          <span className="w-2 h-px" style={{ display: "inline-block", background: "rgba(255,255,255,0.5)" }} />
          <span className="text-[8px] font-mono" style={{ color: "rgba(255,255,255,0.25)" }}>emission lines</span>
        </div>
        <div className="flex items-center gap-1">
          <span className="w-2 h-px" style={{ display: "inline-block", background: "#00ffcc" }} />
          <span className="text-[8px] font-mono" style={{ color: "rgba(255,255,255,0.25)" }}>
            laser ω {enabled ? "(ON)" : "(OFF)"}
          </span>
        </div>
      </div>
      <p className="text-[8px] leading-relaxed font-mono" style={{ color: "rgba(255,255,255,0.22)" }}>
        Align cursor with a bright line to drive a quantum transition.
      </p>
    </div>
  );
}
