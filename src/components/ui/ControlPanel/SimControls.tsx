"use client";

/**
 * SimControls.tsx — Play/Pause/Reset + speed selector
 */

import { motion } from "framer-motion";
import { useSimulationStore } from "@/stores/simulationStore";
import { useLaserStore }      from "@/stores/laserStore";

const SPEEDS = [1, 2, 4, 8] as const;

export default function SimControls() {
  const { playing, stepsPerFrame, gpuReady, stateLabel,
          setPlaying, setStepsPerFrame, setStateLabel } = useSimulationStore();
  const { resetTime } = useLaserStore();

  function handleReset() {
    setPlaying(false);
    resetTime();
    // Re-set the same state to trigger wavefunction reset in workspace
    setStateLabel(stateLabel);
  }

  return (
    <div className="flex flex-col gap-3">
      {/* Play / Pause / Reset row */}
      <div className="flex gap-2">
        <motion.button
          onClick={() => setPlaying(!playing)}
          disabled={!gpuReady}
          whileTap={{ scale: 0.92 }}
          className="flex-1 py-1.5 rounded-lg text-xs font-mono transition-all"
          style={{
            background: playing ? "rgba(255,45,45,0.15)" : "rgba(30,144,255,0.18)",
            border: playing ? "1px solid rgba(255,45,45,0.4)" : "1px solid rgba(30,144,255,0.4)",
            color: playing ? "#ff2d2d" : "#1e90ff",
            opacity: gpuReady ? 1 : 0.35,
          }}
        >
          {playing ? "⏸ Pause" : "▶ Play"}
        </motion.button>

        <motion.button
          onClick={handleReset}
          whileTap={{ scale: 0.92 }}
          className="px-3 py-1.5 rounded-lg text-xs font-mono"
          style={{
            background: "rgba(255,255,255,0.04)",
            border: "1px solid rgba(255,255,255,0.08)",
            color: "rgba(255,255,255,0.5)",
          }}
        >
          ↺ Reset
        </motion.button>
      </div>

      {/* Speed multiplier */}
      <div className="flex flex-col gap-1">
        <span className="text-[11px]" style={{ color: "rgba(255,255,255,0.4)" }}>
          Steps / frame
        </span>
        <div className="grid grid-cols-4 gap-1">
          {SPEEDS.map((s) => (
            <motion.button
              key={s}
              onClick={() => setStepsPerFrame(s)}
              whileTap={{ scale: 0.92 }}
              className="py-0.5 rounded-md text-xs font-mono"
              style={{
                background: stepsPerFrame === s ? "rgba(255,215,0,0.15)" : "rgba(255,255,255,0.04)",
                border: stepsPerFrame === s ? "1px solid rgba(255,215,0,0.4)" : "1px solid rgba(255,255,255,0.07)",
                color: stepsPerFrame === s ? "#ffd700" : "rgba(255,255,255,0.4)",
              }}
            >
              {s}×
            </motion.button>
          ))}
        </div>
      </div>
    </div>
  );
}
