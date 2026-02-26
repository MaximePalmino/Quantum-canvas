"use client";

/**
 * StateInitSection.tsx — Orbital state picker
 * Renders as a compact row of tabs suitable for the top bar.
 */

import { motion } from "framer-motion";
import { ORBITAL_STATES } from "@/lib/analyticalWavefunctions";
import type { OrbitalState } from "@/lib/analyticalWavefunctions";
import { useSimulationStore } from "@/stores/simulationStore";

export default function StateInitSection() {
  const { stateLabel, setStateLabel } = useSimulationStore();

  return (
    <div className="flex items-center gap-1.5">
      <span
        className="text-[9px] uppercase tracking-widest font-mono mr-1 flex-shrink-0"
        style={{ color: "rgba(255,255,255,0.30)" }}
      >
        State
      </span>
      {ORBITAL_STATES.map((s) => {
        const active = stateLabel === s.id;
        return (
          <motion.button
            key={s.id}
            onClick={() => setStateLabel(s.id as OrbitalState)}
            whileTap={{ scale: 0.92 }}
            title={s.description}
            className="relative rounded-lg px-3 py-1 text-[11px] font-mono transition-all"
            style={{
              background: active ? "rgba(30,144,255,0.20)" : "rgba(255,255,255,0.04)",
              border:     active ? "1px solid rgba(30,144,255,0.55)" : "1px solid rgba(255,255,255,0.08)",
              color:      active ? "#1e90ff" : "rgba(255,255,255,0.55)",
              letterSpacing: "0.02em",
            }}
          >
            {s.label}
            {s.bonus && (
              <span
                className="absolute -top-1.5 -right-1.5 text-[8px] leading-none rounded-full px-1 py-px font-sans font-semibold"
                style={{
                  background: active ? "rgba(160,80,255,0.85)" : "rgba(120,60,200,0.70)",
                  color: "#e8d0ff",
                  border: "1px solid rgba(180,100,255,0.4)",
                  pointerEvents: "none",
                }}
              >
                ±m
              </span>
            )}
          </motion.button>
        );
      })}
    </div>
  );
}
