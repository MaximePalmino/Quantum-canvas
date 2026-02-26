"use client";

/**
 * VizControlPanel.tsx
 *
 * Full color & rendering controls for the electron cloud.
 *
 * Sections:
 *   0. Viz mode toggle: 3D Volume / 2D Slice + Phase / Density
 *   1. Color scheme selector (5 modes, each with a short physical explanation)
 *   2. Custom color swatches (only shown when scheme = "custom")
 *   3. Post-processing sliders: brightness, contrast, gamma, sigma
 *   4. Reset to defaults button
 *
 * All state lives in vizStore / simulationStore — this component is purely presentational.
 */

import { motion } from "framer-motion";
import { useVizStore, type ColorScheme } from "@/stores/vizStore";
import { useSimulationStore } from "@/stores/simulationStore";
import type { VizMode, ColorMode } from "@/stores/simulationStore";

// ── Color scheme metadata ─────────────────────────────────────────────────────
const SCHEMES: { id: ColorScheme; label: string; desc: string }[] = [
  {
    id:    "domain",
    label: "Domain",
    desc:  "Hue = phase angle of ψ. Standard quantum-chemistry convention — blue/red for ±Re, teal/orange for ±Im. Phase grows during time evolution.",
  },
  {
    id:    "custom",
    label: "Custom",
    desc:  "Pick your own colors for the four phase quadrants: +Re, −Re, +Im, −Im.",
  },
  {
    id:    "spectral",
    label: "Spectral",
    desc:  "Hue matches the dominant emission wavelength of the selected state (Hα red for 2p, Lyman UV violet for 1s…). The one direct link to the spectrum.",
  },
  {
    id:    "density",
    label: "Density",
    desc:  "Monochrome: brightness ∝ |ψ|². No phase information — just probability density.",
  },
  {
    id:    "phase-wheel",
    label: "Phase Wheel",
    desc:  "Smooth HSL wheel: red = +1 real, cyan = −1 real. Standard complex-analysis convention.",
  },
];

// ── Tiny labeled slider ───────────────────────────────────────────────────────
function Slider({
  label,
  value,
  min,
  max,
  step,
  unit,
  onChange,
}: {
  label:    string;
  value:    number;
  min:      number;
  max:      number;
  step:     number;
  unit?:    string;
  onChange: (v: number) => void;
}) {
  return (
    <div className="flex flex-col gap-0.5">
      <div className="flex items-center justify-between">
        <span className="text-[9px] font-mono" style={{ color: "rgba(255,255,255,0.40)" }}>
          {label}
        </span>
        <span className="text-[9px] font-mono tabular-nums" style={{ color: "rgba(255,255,255,0.55)" }}>
          {value.toFixed(step < 1 ? 2 : 0)}{unit ?? ""}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full h-1 appearance-none rounded-full cursor-pointer"
        style={{
          background: `linear-gradient(to right, rgba(30,144,255,0.8) 0%, rgba(30,144,255,0.8) ${
            ((value - min) / (max - min)) * 100
          }%, rgba(255,255,255,0.12) ${
            ((value - min) / (max - min)) * 100
          }%, rgba(255,255,255,0.12) 100%)`,
          accentColor: "#1e90ff",
        }}
      />
    </div>
  );
}

// ── Color swatch with native color picker ─────────────────────────────────────
function ColorSwatch({
  label,
  value,
  onChange,
}: {
  label:    string;
  value:    string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="flex items-center gap-1.5 cursor-pointer group">
      <input
        type="color"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-5 h-5 rounded cursor-pointer border-0 p-0"
        style={{
          background: "transparent",
          outline: "none",
        }}
      />
      <span
        className="text-[9px] font-mono"
        style={{ color: "rgba(255,255,255,0.45)" }}
      >
        {label}
      </span>
      {/* Glow dot */}
      <span
        className="ml-auto w-2 h-2 rounded-full flex-shrink-0"
        style={{ background: value, boxShadow: `0 0 5px ${value}` }}
      />
    </label>
  );
}

// ── Main component ─────────────────────────────────────────────────────────────
export default function VizControlPanel() {
  const {
    colorScheme,  setColorScheme,
    brightness,   setBrightness,
    contrast,     setContrast,
    gamma,        setGamma,
    sigma,        setSigma,
    colorPosReal, setColorPosReal,
    colorNegReal, setColorNegReal,
    colorPosImag, setColorPosImag,
    colorNegImag, setColorNegImag,
    resetDefaults,
  } = useVizStore();

  const { vizMode, colorMode, setVizMode, setColorMode,
          showLaser, showPhotons, setShowLaser, setShowPhotons } = useSimulationStore();

  const activeScheme = SCHEMES.find((s) => s.id === colorScheme)!;

  return (
    <div className="flex flex-col gap-3">
      {/* Section header */}
      <p
        className="text-[9px] uppercase tracking-widest font-mono"
        style={{ color: "rgba(255,255,255,0.28)" }}
      >
        Visualization
      </p>

      {/* ── Viz mode: 3D Volume / 2D Slice ───────────────────────────────── */}
      <div className="flex flex-col gap-1.5">
        <p className="text-[9px] font-mono" style={{ color: "rgba(255,255,255,0.35)" }}>
          Render mode
        </p>
        <div className="grid grid-cols-2 gap-1">
          {([
            ["3d-volume", "3D Volume"],
            ["2d-slice",  "2D Slice"],
          ] as [VizMode, string][]).map(([v, label]) => (
            <motion.button
              key={v}
              onClick={() => setVizMode(v)}
              whileTap={{ scale: 0.92 }}
              className="py-1 rounded-md text-[9px] font-mono transition-colors"
              style={{
                background: vizMode === v ? "rgba(0,255,204,0.12)" : "rgba(255,255,255,0.04)",
                border: vizMode === v ? "1px solid rgba(0,255,204,0.4)" : "1px solid rgba(255,255,255,0.07)",
                color: vizMode === v ? "#00ffcc" : "rgba(255,255,255,0.45)",
              }}
            >
              {label}
            </motion.button>
          ))}
        </div>
      </div>

      {/* ── Color mode: Phase / Density ───────────────────────────────────── */}
      <div className="flex flex-col gap-1">
        <p className="text-[9px] font-mono" style={{ color: "rgba(255,255,255,0.35)" }}>
          Color mode
        </p>
        <div className="grid grid-cols-2 gap-1">
          {([
            ["domain",  "Phase"],
            ["density", "Density"],
          ] as [ColorMode, string][]).map(([v, label]) => (
            <motion.button
              key={v}
              onClick={() => setColorMode(v)}
              whileTap={{ scale: 0.92 }}
              className="py-1 rounded-md text-[9px] font-mono transition-colors"
              style={{
                background: colorMode === v ? "rgba(255,140,0,0.12)" : "rgba(255,255,255,0.04)",
                border: colorMode === v ? "1px solid rgba(255,140,0,0.4)" : "1px solid rgba(255,255,255,0.07)",
                color: colorMode === v ? "#ff8c00" : "rgba(255,255,255,0.45)",
              }}
            >
              {label}
            </motion.button>
          ))}
        </div>
      </div>

      {/* ── Scene overlays ───────────────────────────────────────────────── */}
      <div className="flex flex-col gap-1.5">
        <p className="text-[9px] font-mono" style={{ color: "rgba(255,255,255,0.35)" }}>
          Scene overlays
        </p>
        <div className="flex flex-col gap-1">
          {([
            [showLaser,   setShowLaser,   "Laser beam"],
            [showPhotons, setShowPhotons, "Photon emission"],
          ] as [boolean, (v: boolean) => void, string][]).map(([val, setter, label]) => (
            <motion.button
              key={label}
              onClick={() => setter(!val)}
              whileTap={{ scale: 0.92 }}
              className="flex items-center gap-2 px-2 py-1 rounded-md text-[9px] font-mono transition-colors"
              style={{
                background: val ? "rgba(30,144,255,0.12)" : "rgba(255,255,255,0.04)",
                border:     val ? "1px solid rgba(30,144,255,0.4)" : "1px solid rgba(255,255,255,0.07)",
                color:      val ? "rgba(30,144,255,1)" : "rgba(255,255,255,0.35)",
              }}
            >
              <span style={{
                width: 6, height: 6, borderRadius: "50%", flexShrink: 0,
                background: val ? "#1e90ff" : "rgba(255,255,255,0.2)",
                boxShadow: val ? "0 0 4px #1e90ff" : "none",
                display: "inline-block",
              }} />
              {label}
            </motion.button>
          ))}
        </div>
      </div>

      <div className="w-full h-px" style={{ background: "rgba(255,255,255,0.06)" }} />
      <div className="flex flex-col gap-1.5">
        <p className="text-[9px] font-mono" style={{ color: "rgba(255,255,255,0.35)" }}>
          Color scheme
        </p>
        <div className="flex flex-wrap gap-1">
          {SCHEMES.map((s) => (
            <button
              key={s.id}
              onClick={() => setColorScheme(s.id)}
              className="rounded-md px-2 py-0.5 text-[9px] font-mono transition-all"
              style={{
                background:
                  colorScheme === s.id
                    ? "rgba(30,144,255,0.25)"
                    : "rgba(255,255,255,0.05)",
                border:
                  colorScheme === s.id
                    ? "1px solid rgba(30,144,255,0.6)"
                    : "1px solid rgba(255,255,255,0.08)",
                color:
                  colorScheme === s.id
                    ? "rgba(30,144,255,1)"
                    : "rgba(255,255,255,0.45)",
              }}
            >
              {s.label}
            </button>
          ))}
        </div>
        {/* Active scheme description */}
        <p
          className="text-[9px] leading-relaxed"
          style={{ color: "rgba(255,255,255,0.38)" }}
        >
          {activeScheme.desc}
        </p>
      </div>

      {/* ── Custom color swatches (only when scheme = custom) ─────────────── */}
      {colorScheme === "custom" && (
        <div className="flex flex-col gap-1.5">
          <div className="w-full h-px" style={{ background: "rgba(255,255,255,0.06)" }} />
          <p className="text-[9px] font-mono" style={{ color: "rgba(255,255,255,0.35)" }}>
            Phase colors
          </p>
          <div className="flex flex-col gap-1.5">
            <ColorSwatch label="+Re(ψ)  positive lobe" value={colorPosReal} onChange={setColorPosReal} />
            <ColorSwatch label="−Re(ψ)  negative lobe" value={colorNegReal} onChange={setColorNegReal} />
            <ColorSwatch label="+Im(ψ)  ¼π phase"      value={colorPosImag} onChange={setColorPosImag} />
            <ColorSwatch label="−Im(ψ)  ¾π phase"      value={colorNegImag} onChange={setColorNegImag} />
          </div>
        </div>
      )}

      <div className="w-full h-px" style={{ background: "rgba(255,255,255,0.06)" }} />

      {/* ── Post-processing sliders ───────────────────────────────────────── */}
      <div className="flex flex-col gap-2">
        <p className="text-[9px] font-mono" style={{ color: "rgba(255,255,255,0.35)" }}>
          Rendering
        </p>
        <Slider
          label="Brightness"
          value={brightness}
          min={0.1} max={3.0} step={0.05}
          onChange={setBrightness}
        />
        <Slider
          label="Contrast"
          value={contrast}
          min={0.5} max={3.0} step={0.05}
          onChange={setContrast}
        />
        <Slider
          label="Density gamma"
          value={gamma}
          min={0.1} max={2.0} step={0.05}
          onChange={setGamma}
        />
        <Slider
          label="Cloud opacity"
          value={sigma}
          min={10} max={200} step={1}
          onChange={setSigma}
        />
      </div>

      <div className="w-full h-px" style={{ background: "rgba(255,255,255,0.06)" }} />

      {/* ── Reset button ──────────────────────────────────────────────────── */}
      <button
        onClick={resetDefaults}
        className="w-full rounded-lg py-1 text-[9px] font-mono uppercase tracking-widest transition-all"
        style={{
          background: "rgba(255,255,255,0.04)",
          border:     "1px solid rgba(255,255,255,0.08)",
          color:      "rgba(255,255,255,0.35)",
        }}
        onMouseEnter={(e) => {
          (e.currentTarget as HTMLButtonElement).style.background = "rgba(255,255,255,0.08)";
          (e.currentTarget as HTMLButtonElement).style.color = "rgba(255,255,255,0.6)";
        }}
        onMouseLeave={(e) => {
          (e.currentTarget as HTMLButtonElement).style.background = "rgba(255,255,255,0.04)";
          (e.currentTarget as HTMLButtonElement).style.color = "rgba(255,255,255,0.35)";
        }}
      >
        Reset defaults
      </button>
    </div>
  );
}
