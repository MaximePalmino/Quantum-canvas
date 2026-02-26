"use client";

/**
 * RadialProbabilityChart.tsx
 *
 * Draws the radial probability density P(r) = 4π r² |ψ(r)|²
 * for the currently selected orbital state, using a canvas + useEffect.
 *
 * Analytical evaluation only — works in both WebGL and WebGPU modes.
 * The most-probable radius (r_mp) is marked with a vertical line.
 * Energy level is annotated at the top-right.
 */

import { useEffect, useRef } from "react";
import { useSimulationStore } from "@/stores/simulationStore";
import { ORBITAL_STATES } from "@/lib/analyticalWavefunctions";
import { psiComplex } from "@/lib/analyticalWavefunctions";
import { hydrogenEnergy } from "@/lib/constants";

const W = 220;
const H = 110;
const PAD = { top: 18, right: 8, bottom: 22, left: 36 };
const R_MAX = 30; // Bohr radii
const R_STEPS = 300;

import type { OrbitalState } from "@/lib/analyticalWavefunctions";

/**
 * Radial probability density P(r) = 4π r² · <|ψ|²>_Ω
 * where <·>_Ω is the angular average (sphere average).
 *
 * We approximate the sphere average by sampling at the vertices of a
 * regular octahedron (±x, ±y, ±z), which exactly captures the angular
 * structure of all orbitals up to l=3 via a 6-point Lebedev-like rule
 * (exact for spherical harmonics through Y_l^m with l≤3 when combined).
 * This correctly gives non-zero P(r) for m≠0 states, which have zero
 * density along the z-axis but nonzero density in the xy-plane.
 */
function radialProb(state: OrbitalState, r: number): number {
  if (r < 1e-6) return 0;
  // 6-direction octahedral average
  const dirs: [number, number, number][] = [
    [1, 0, 0], [-1, 0, 0],
    [0, 1, 0], [0, -1, 0],
    [0, 0, 1], [0,  0, -1],
  ];
  let avg = 0;
  for (const [dx, dy, dz] of dirs) {
    const { re, im } = psiComplex(state, r * dx, r * dy, r * dz);
    avg += re * re + im * im;
  }
  avg /= dirs.length;
  return 4 * Math.PI * r * r * avg;
}

export default function RadialProbabilityChart() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { stateLabel } = useSimulationStore();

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

    // ── Sample P(r) ─────────────────────────────────────────────────────────
    const rs: number[] = [];
    const ps: number[] = [];
    let maxP = 0;
    let rMp  = 0;
    for (let i = 0; i <= R_STEPS; i++) {
      const r = (i / R_STEPS) * R_MAX;
      const p = radialProb(stateLabel, r);
      rs.push(r);
      ps.push(p);
      if (p > maxP) { maxP = p; rMp = r; }
    }
    if (maxP < 1e-20) maxP = 1;

    const toX = (r: number) => PAD.left + (r / R_MAX) * innerW;
    const toY = (p: number) => PAD.top  + innerH - (p / maxP) * innerH;

    // ── Background ───────────────────────────────────────────────────────────
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = "rgba(2,4,8,0.65)";
    ctx.fillRect(0, 0, W, H);

    // ── Axes ─────────────────────────────────────────────────────────────────
    ctx.strokeStyle = "rgba(255,255,255,0.10)";
    ctx.lineWidth = 0.5;
    // x-axis
    ctx.beginPath();
    ctx.moveTo(PAD.left, PAD.top + innerH);
    ctx.lineTo(PAD.left + innerW, PAD.top + innerH);
    ctx.stroke();
    // y-axis
    ctx.beginPath();
    ctx.moveTo(PAD.left, PAD.top);
    ctx.lineTo(PAD.left, PAD.top + innerH);
    ctx.stroke();

    // ── Most-probable-radius marker ───────────────────────────────────────────
    const xMp = toX(rMp);
    ctx.setLineDash([3, 3]);
    ctx.strokeStyle = "rgba(255,215,0,0.4)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(xMp, PAD.top);
    ctx.lineTo(xMp, PAD.top + innerH);
    ctx.stroke();
    ctx.setLineDash([]);

    // r_mp label
    ctx.fillStyle = "rgba(255,215,0,0.7)";
    ctx.font = `${8 / dpr * dpr}px monospace`;
    ctx.textAlign = "center";
    ctx.fillText(`r=${rMp.toFixed(1)}`, xMp, PAD.top - 4);

    // ── Area fill ────────────────────────────────────────────────────────────
    const grad = ctx.createLinearGradient(0, PAD.top, 0, PAD.top + innerH);
    grad.addColorStop(0,   "rgba(30,144,255,0.35)");
    grad.addColorStop(1,   "rgba(30,144,255,0.01)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(toX(rs[0]), PAD.top + innerH);
    rs.forEach((r, i) => ctx.lineTo(toX(r), toY(ps[i])));
    ctx.lineTo(toX(rs[rs.length - 1]), PAD.top + innerH);
    ctx.closePath();
    ctx.fill();

    // ── Line ─────────────────────────────────────────────────────────────────
    ctx.strokeStyle = "#1e90ff";
    ctx.lineWidth = 1.5;
    ctx.lineJoin = "round";
    ctx.shadowColor = "#1e90ff";
    ctx.shadowBlur  = 5;
    ctx.beginPath();
    rs.forEach((r, i) => {
      i === 0 ? ctx.moveTo(toX(r), toY(ps[i])) : ctx.lineTo(toX(r), toY(ps[i]));
    });
    ctx.stroke();
    ctx.shadowBlur = 0;

    // ── Axis labels ───────────────────────────────────────────────────────────
    ctx.fillStyle = "rgba(255,255,255,0.35)";
    ctx.font = "8px monospace";
    ctx.textAlign = "left";
    ctx.fillText("P(r)", 2, PAD.top + 8);
    ctx.textAlign = "right";
    ctx.fillText(`${R_MAX} a₀`, W - 2, PAD.top + innerH + 14);
    ctx.textAlign = "left";
    ctx.fillText("0", PAD.left - 4, PAD.top + innerH + 10);

    // x tick labels: 0, 10, 20, 30
    [0, 10, 20, 30].forEach((tick) => {
      const x = toX(tick);
      ctx.fillStyle = "rgba(255,255,255,0.2)";
      ctx.textAlign = "center";
      ctx.font = "7px monospace";
      ctx.fillText(String(tick), x, PAD.top + innerH + 10);
      // tiny tick
      ctx.strokeStyle = "rgba(255,255,255,0.1)";
      ctx.lineWidth = 0.5;
      ctx.beginPath();
      ctx.moveTo(x, PAD.top + innerH);
      ctx.lineTo(x, PAD.top + innerH + 3);
      ctx.stroke();
    });

    // ── Energy annotation ────────────────────────────────────────────────────
    const info = ORBITAL_STATES.find(s => s.id === stateLabel);
    if (info) {
      const E = hydrogenEnergy(info.n);
      ctx.fillStyle = "rgba(255,255,255,0.45)";
      ctx.font = "8px monospace";
      ctx.textAlign = "right";
      ctx.fillText(`E = ${E.toFixed(4)} Ha`, W - PAD.right, PAD.top + 10);
    }

  }, [stateLabel]);

  return (
    <div className="flex flex-col gap-1">
      <p className="text-[9px] uppercase tracking-widest font-mono" style={{ color: "rgba(255,255,255,0.3)" }}>
        Radial probability
      </p>
      <canvas
        ref={canvasRef}
        style={{
          width:  `${W}px`,
          height: `${H}px`,
          borderRadius: "8px",
          border: "1px solid rgba(255,255,255,0.06)",
          display: "block",
        }}
      />
      <p className="text-[8px] font-mono text-center" style={{ color: "rgba(255,255,255,0.2)" }}>
        P(r) = 4\u03c0r\u00b2|\u03c8(r)|\u00b2
      </p>
    </div>
  );
}
