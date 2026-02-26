"use client";

/**
 * VizModeToggle.tsx — 3D Volume / 2D Slice toggle + domain/density color mode
 */

import { motion } from "framer-motion";
import { useSimulationStore } from "@/stores/simulationStore";
import type { VizMode, ColorMode } from "@/stores/simulationStore";

export default function VizModeToggle() {
  const { vizMode, colorMode, setVizMode, setColorMode } = useSimulationStore();

  return (
    <div className="flex flex-col gap-2">
      <p className="text-[11px] uppercase tracking-widest" style={{ color: "rgba(255,255,255,0.4)" }}>
        Visualization
      </p>

      {/* Viz mode */}
      <div className="grid grid-cols-2 gap-1">
        {([
          ["3d-volume", "3D Volume"],
          ["2d-slice",  "2D Slice"],
        ] as [VizMode, string][]).map(([v, label]) => (
          <motion.button
            key={v}
            onClick={() => setVizMode(v)}
            whileTap={{ scale: 0.92 }}
            className="py-1 rounded-md text-xs transition-colors"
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

      {/* Color mode */}
      <div className="grid grid-cols-2 gap-1">
        {([
          ["domain",  "Phase"],
          ["density", "Density"],
        ] as [ColorMode, string][]).map(([v, label]) => (
          <motion.button
            key={v}
            onClick={() => setColorMode(v)}
            whileTap={{ scale: 0.92 }}
            className="py-1 rounded-md text-xs transition-colors"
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
  );
}
