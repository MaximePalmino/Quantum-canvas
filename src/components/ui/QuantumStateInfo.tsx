"use client";

/**
 * QuantumStateInfo.tsx
 *
 * Educational panel that tells the user:
 *   1. What the current orbital state is (n, l, m, energy, description)
 *   2. What pressing Play actually does (TDSE time evolution explained briefly)
 *   3. What the laser is doing when it's ON (resonance context)
 *   4. A live resonance match indicator when ω is near a transition
 *
 * Deliberately written as prose / short sentences — aimed at physics students.
 */

import { useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useSimulationStore } from "@/stores/simulationStore";
import { useLaserStore }      from "@/stores/laserStore";
import { useVizStore }        from "@/stores/vizStore";
import { ORBITAL_STATES }     from "@/lib/analyticalWavefunctions";
import { HYDROGEN_TRANSITIONS, hydrogenEnergy } from "@/lib/constants";

// Nearest resonance within this fractional tolerance triggers highlight
const RESONANCE_TOL = 0.012;

function nearestTransition(omega: number) {
  let best = HYDROGEN_TRANSITIONS[0];
  let bestDiff = Infinity;
  for (const t of HYDROGEN_TRANSITIONS) {
    const d = Math.abs(t.omega - omega);
    if (d < bestDiff) { bestDiff = d; best = t; }
  }
  return { transition: best, diff: bestDiff, frac: bestDiff / best.omega };
}

export default function QuantumStateInfo() {
  const { stateLabel, playing, webgpuActive } = useSimulationStore();
  const { omega, enabled, amplitude }         = useLaserStore();
  const { colorScheme, colorPosReal, colorNegReal, colorPosImag, colorNegImag } = useVizStore();

  const info = useMemo(
    () => ORBITAL_STATES.find(s => s.id === stateLabel),
    [stateLabel],
  );

  const { transition: nearRes, frac: resFrac } = useMemo(
    () => nearestTransition(omega),
    [omega],
  );

  const isOnResonance = resFrac < RESONANCE_TOL;
  const E = info ? hydrogenEnergy(info.n) : -0.5;

  // State description lines
  const stateLine1 = info
    ? `n=${info.n}, l=${info.l}, m=${info.m} — ${info.description}`
    : "";
  const energyLine  = `E = ${E.toFixed(4)} Hartree (${(E * 27.2114).toFixed(2)} eV)`;

  // What Play does — varies by mode
  const playDescription = webgpuActive
    ? "Play runs the split-operator TDSE on a 64³ grid (dt=0.01 a.u.). Each step applies: ½V → FFT → K → FFT⁻¹ → ½V. The wavefunction ψ(r,t) accumulates phase and may spread, tunnel, or oscillate depending on the laser field."
    : "Play would advance the TDSE — but WebGPU is unavailable. The 3D view shows the static analytical orbital shape. Enable WebGPU (Chrome 113+) for live time evolution.";

  // Laser context
  let laserContext = "";
  if (enabled && amplitude > 0.001) {
    laserContext = isOnResonance
      ? `Laser is ON at ${nearRes.label} resonance (ω=${nearRes.omega.toFixed(4)} a.u.). The electron will be driven to the n=${nearRes.to} level — watch the wavefunction reshape.`
      : `Laser is ON (ω=${omega.toFixed(4)} a.u.). Nearest resonance is ${nearRes.label} at ${nearRes.omega.toFixed(4)} a.u. (${(resFrac * 100).toFixed(1)}% off). Little transition will occur.`;
  } else if (enabled && amplitude <= 0.001) {
    laserContext = "Laser is ON but amplitude is near zero — effectively no field.";
  }

  return (
    <div
      className="glass rounded-2xl flex flex-col gap-3"
      style={{ padding: "14px 14px", width: 230 }}
    >
      {/* State header */}
      <div>
        <div className="flex items-baseline justify-between gap-2">
          <span
            className="text-[15px] font-mono font-bold"
            style={{ color: "#1e90ff" }}
          >
            {stateLabel}
          </span>
          <span
            className="text-[9px] font-mono"
            style={{ color: "rgba(255,255,255,0.35)" }}
          >
            orbital
          </span>
        </div>
        <p className="text-[10px] mt-0.5 font-mono" style={{ color: "rgba(255,255,255,0.55)" }}>
          {stateLine1}
        </p>
        <p className="text-[10px] mt-0.5 font-mono" style={{ color: "rgba(255,215,0,0.75)" }}>
          {energyLine}
        </p>
      </div>

      <div className="w-full h-px" style={{ background: "rgba(255,255,255,0.06)" }} />

      {/* What is Play */}
      <div>
        <p
          className="text-[9px] uppercase tracking-widest mb-1"
          style={{ color: "rgba(255,255,255,0.30)" }}
        >
          {playing ? "▶ Simulating" : "▶ Play runs…"}
        </p>
        <p
          className="text-[10px] leading-relaxed"
          style={{ color: "rgba(255,255,255,0.50)" }}
        >
          {playDescription}
        </p>
      </div>

      {/* Laser context */}
      <AnimatePresence>
        {(enabled) && (
          <motion.div
            key="laser-ctx"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
          >
            <div className="w-full h-px mb-3" style={{ background: "rgba(255,255,255,0.06)" }} />
            {/* Resonance indicator dot */}
            <div className="flex items-start gap-2">
              <span
                className="mt-0.5 w-2 h-2 rounded-full flex-shrink-0"
                style={{
                  background: isOnResonance ? "#00ffcc" : "rgba(255,255,255,0.25)",
                  boxShadow:  isOnResonance ? "0 0 8px #00ffcc" : "none",
                }}
              />
              <p
                className="text-[10px] leading-relaxed"
                style={{ color: isOnResonance ? "rgba(0,255,204,0.85)" : "rgba(255,255,255,0.45)" }}
              >
                {laserContext}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Color key — adapts to active color scheme */}
      <div className="w-full h-px" style={{ background: "rgba(255,255,255,0.06)" }} />
      <div>
        <p
          className="text-[9px] uppercase tracking-widest mb-1.5"
          style={{ color: "rgba(255,255,255,0.30)" }}
        >
          {colorScheme === "density"
            ? "Density mode"
            : colorScheme === "spectral"
            ? "Spectral mode"
            : "Phase color key"}
        </p>

        {/* Domain / Custom / Phase-wheel: show 4-stop phase key */}
        {(colorScheme === "domain" || colorScheme === "custom" || colorScheme === "phase-wheel") && (
          <>
            <div className="flex flex-wrap gap-x-3 gap-y-1">
              {[
                { color: colorScheme === "custom" ? colorPosReal : "#1e90ff", label: "+Re(ψ)" },
                { color: colorScheme === "custom" ? colorNegReal : "#ff2d2d", label: "−Re(ψ)" },
                { color: colorScheme === "custom" ? colorPosImag : "#00ffcc", label: "+Im(ψ)" },
                { color: colorScheme === "custom" ? colorNegImag : "#ff8c00", label: "−Im(ψ)" },
              ].map(({ color, label }) => (
                <div key={label} className="flex items-center gap-1">
                  <span
                    className="w-2 h-2 rounded-full flex-shrink-0"
                    style={{ background: color, boxShadow: `0 0 4px ${color}` }}
                  />
                  <span className="text-[9px] font-mono" style={{ color: "rgba(255,255,255,0.40)" }}>
                    {label}
                  </span>
                </div>
              ))}
            </div>
            {colorScheme === "domain" && (
              <p className="text-[9px] mt-1.5 leading-relaxed" style={{ color: "rgba(255,255,255,0.28)" }}>
                Colors encode quantum phase angle — NOT the emission spectrum. Teal/orange only appear
                when Im(ψ) grows during time evolution.
              </p>
            )}
            {colorScheme === "phase-wheel" && (
              <p className="text-[9px] mt-1.5 leading-relaxed" style={{ color: "rgba(255,255,255,0.28)" }}>
                Standard complex-analysis HSL wheel. Red = +1 real, cyan = −1 real. Smooth hue for all
                intermediate phases.
              </p>
            )}
          </>
        )}

        {/* Spectral: explain the emission link */}
        {colorScheme === "spectral" && (
          <p className="text-[9px] leading-relaxed" style={{ color: "rgba(255,255,255,0.38)" }}>
            Hue matches the dominant emission wavelength of this state. This IS the physical link to
            the spectrum — the color you see here corresponds to the photon emitted when the electron
            falls to a lower level. Opposite lobe = complementary hue (180° away).
          </p>
        )}

        {/* Density: explain no phase */}
        {colorScheme === "density" && (
          <p className="text-[9px] leading-relaxed" style={{ color: "rgba(255,255,255,0.38)" }}>
            Brightness ∝ |ψ|² — pure probability density with no phase information. Use this to see
            where the electron is most likely to be found, without any color-from-phase.
          </p>
        )}
      </div>
    </div>
  );
}
