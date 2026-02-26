"use client";

/**
 * LaserSection.tsx — Laser controls with resonance feedback
 *
 * The frequency slider shows tick marks at every hydrogen transition and
 * displays the nearest transition label + % detuning so the user knows
 * exactly which state-to-state jump they are driving.
 */

import { useMemo } from "react";
import { motion } from "framer-motion";
import { useLaserStore } from "@/stores/laserStore";
import { useSimulationStore } from "@/stores/simulationStore";
import {
  LASER_OMEGA_MIN, LASER_OMEGA_MAX, LASER_E0_MIN, LASER_E0_MAX,
  HYDROGEN_TRANSITIONS,
} from "@/lib/constants";
import ResonanceMarkers from "@/components/ui/ResonanceMarkers";

const TOL = 0.015; // fractional tolerance for "on resonance" glow

function nearestTransition(omega: number) {
  let best = HYDROGEN_TRANSITIONS[0];
  let bestDiff = Infinity;
  for (const t of HYDROGEN_TRANSITIONS) {
    const d = Math.abs(t.omega - omega);
    if (d < bestDiff) { bestDiff = d; best = t; }
  }
  const frac = bestDiff / best.omega;
  return { t: best, frac, onRes: frac < TOL };
}

function SliderRow({
  label, value, min, max, step, unit, format, onChange, children,
}: {
  label: string; value: number; min: number; max: number; step: number;
  unit: string; format?: (v: number) => string;
  onChange: (v: number) => void;
  children?: React.ReactNode;
}) {
  const frac = (value - min) / (max - min);
  const display = format ? format(value) : value.toFixed(4);

  return (
    <div className="flex flex-col gap-1">
      <div className="flex justify-between items-baseline">
        <span className="text-[11px]" style={{ color: "rgba(255,255,255,0.5)" }}>{label}</span>
        <span className="text-[11px] font-mono" style={{ color: "#1e90ff" }}>
          {display} <span style={{ color: "rgba(255,255,255,0.3)" }}>{unit}</span>
        </span>
      </div>
      <div className="relative w-full">
        <input
          type="range"
          min={min} max={max} step={step} value={value}
          onChange={(e) => onChange(parseFloat(e.target.value))}
          className="w-full h-1 appearance-none rounded-full cursor-pointer"
          style={{
            background: `linear-gradient(to right, #1e90ff ${frac * 100}%, rgba(255,255,255,0.1) ${frac * 100}%)`,
            outline: "none",
          }}
        />
        {children}
      </div>
    </div>
  );
}

export default function LaserSection() {
  const { enabled, omega, amplitude, polarization,
          setEnabled, setOmega, setAmplitude, setPolarization } = useLaserStore();
  const { stateLabel } = useSimulationStore();

  const { t: nearest, frac: resFrac, onRes } = useMemo(
    () => nearestTransition(omega),
    [omega],
  );

  // Only show resonance hint when laser is enabled
  const showHint = enabled && amplitude > 0.001;

  return (
    <div className="flex flex-col gap-3">
      {/* Header + toggle */}
      <div className="flex items-center justify-between">
        <p className="text-[11px] uppercase tracking-widest" style={{ color: "rgba(255,255,255,0.4)" }}>
          Laser Field
        </p>
        <motion.button
          onClick={() => setEnabled(!enabled)}
          whileTap={{ scale: 0.9 }}
          className="px-3 py-0.5 rounded-full text-[11px] font-mono transition-colors"
          style={{
            background: enabled ? "rgba(0,255,204,0.15)" : "rgba(255,255,255,0.04)",
            border:     enabled ? "1px solid rgba(0,255,204,0.5)" : "1px solid rgba(255,255,255,0.08)",
            color:      enabled ? "#00ffcc" : "rgba(255,255,255,0.35)",
          }}
        >
          {enabled ? "ON" : "OFF"}
        </motion.button>
      </div>

      {/* Frequency slider */}
      <SliderRow
        label="Frequency ω" unit="a.u."
        value={omega} min={LASER_OMEGA_MIN} max={LASER_OMEGA_MAX} step={0.001}
        onChange={setOmega}
        format={(v) => v.toFixed(4)}
      >
        <ResonanceMarkers valueFrac={(omega - LASER_OMEGA_MIN) / (LASER_OMEGA_MAX - LASER_OMEGA_MIN)} />
      </SliderRow>

      {/* Resonance readout — always visible so user understands the slider */}
      <div
        className="flex items-center gap-2 rounded-lg px-2.5 py-1.5"
        style={{
          background: onRes
            ? "rgba(0,255,204,0.08)"
            : "rgba(255,255,255,0.03)",
          border: onRes
            ? "1px solid rgba(0,255,204,0.30)"
            : "1px solid rgba(255,255,255,0.06)",
          transition: "background 0.3s, border 0.3s",
        }}
      >
        <span
          className="w-1.5 h-1.5 rounded-full flex-shrink-0"
          style={{
            background: onRes ? "#00ffcc" : "rgba(255,255,255,0.20)",
            boxShadow:  onRes ? "0 0 6px #00ffcc" : "none",
            transition: "background 0.3s",
          }}
        />
        <div className="flex flex-col">
          <span
            className="text-[9px] font-mono"
            style={{ color: onRes ? "#00ffcc" : "rgba(255,255,255,0.40)" }}
          >
            {nearest.label}
            {onRes
              ? " — on resonance"
              : ` — ${(resFrac * 100).toFixed(1)}% off`}
          </span>
          <span className="text-[8px] font-mono" style={{ color: "rgba(255,255,255,0.22)" }}>
            {nearest.label}: n={nearest.from} → n={nearest.to}
            {" "}· ω={nearest.omega.toFixed(4)} a.u.
          </span>
        </div>
      </div>

      {/* Amplitude slider */}
      <SliderRow
        label="Amplitude E₀" unit="a.u."
        value={amplitude} min={LASER_E0_MIN} max={LASER_E0_MAX} step={0.001}
        onChange={setAmplitude}
        format={(v) => v.toFixed(4)}
      />

      {/* Polarization */}
      <div className="flex flex-col gap-1">
        <span className="text-[11px]" style={{ color: "rgba(255,255,255,0.5)" }}>Polarization</span>
        <div className="grid grid-cols-2 gap-1">
          {(["linear", "circular"] as const).map((p) => (
            <motion.button
              key={p}
              onClick={() => setPolarization(p)}
              whileTap={{ scale: 0.92 }}
              className="py-1 rounded-md text-xs capitalize transition-colors"
              style={{
                background: polarization === p ? "rgba(255,140,0,0.2)" : "rgba(255,255,255,0.04)",
                border:     polarization === p ? "1px solid rgba(255,140,0,0.5)" : "1px solid rgba(255,255,255,0.07)",
                color:      polarization === p ? "#ff8c00" : "rgba(255,255,255,0.5)",
              }}
            >
              {p}
            </motion.button>
          ))}
        </div>
      </div>

      {/* Context hint */}
      {showHint && (
        <p className="text-[8px] leading-relaxed font-mono" style={{ color: "rgba(255,255,255,0.25)" }}>
          {onRes
            ? `At ${nearest.label} resonance — the wavefunction will reshape as the electron is driven to n=${nearest.to}. Watch the 3D orbital change shape over time.`
            : `Detune the slider to a bright line on the spectrum below to drive a transition. Current frequency is ${(resFrac * 100).toFixed(1)}% off ${nearest.label}.`
          }
        </p>
      )}
      {!showHint && enabled && (
        <p className="text-[8px] font-mono" style={{ color: "rgba(255,255,255,0.20)" }}>
          Increase Amplitude E₀ to couple the field to the electron.
        </p>
      )}
      {!enabled && (
        <p className="text-[8px] font-mono" style={{ color: "rgba(255,255,255,0.18)" }}>
          Turn ON to inject photons. Tune ω to a spectral line to drive a transition.
        </p>
      )}
    </div>
  );
}
