"use client";

/**
 * SimStatusHUD.tsx
 *
 * Minimal status bar that floats just below the atom (horizontally centred).
 * Shows: simulation time, norm ‖ψ‖², current energy ⟨E⟩, playing indicator.
 *
 * Only meaningful when WebGPU is active (hides otherwise).
 */

import { useSimulationStore } from "@/stores/simulationStore";
import { useLaserStore }      from "@/stores/laserStore";
import type { ObservablesHistory } from "@/hooks/useObservables";

interface Props {
  history: ObservablesHistory;
}

function Stat({ label, value, unit, color }: {
  label: string; value: string; unit: string; color?: string;
}) {
  return (
    <div className="flex flex-col items-center gap-0.5">
      <span className="text-[8px] uppercase tracking-widest font-mono" style={{ color: "rgba(255,255,255,0.28)" }}>
        {label}
      </span>
      <span
        className="text-[11px] font-mono tabular-nums"
        style={{ color: color ?? "rgba(255,255,255,0.70)" }}
      >
        {value}
        <span className="text-[8px] ml-0.5" style={{ color: "rgba(255,255,255,0.28)" }}>{unit}</span>
      </span>
    </div>
  );
}

export default function SimStatusHUD({ history }: Props) {
  const { playing, webgpuActive } = useSimulationStore();
  const { time } = useLaserStore();

  const latestEnergy  = history.energy.at(-1)  ?? -0.5;
  const latestNorm    = history.norm.at(-1)     ?? 1.0;
  const latestDipole  = history.dipoleZ.at(-1)  ?? 0.0;

  if (!webgpuActive) {
    // WebGL fallback — show sim time + playing state only
    return (
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-1.5">
          <span
            className="w-1.5 h-1.5 rounded-full"
            style={{
              background: playing ? "#00ffcc" : "rgba(255,255,255,0.2)",
              boxShadow:  playing ? "0 0 6px #00ffcc" : "none",
            }}
          />
          <span className="text-[9px] font-mono uppercase tracking-widest"
            style={{ color: playing ? "#00ffcc" : "rgba(255,255,255,0.25)" }}>
            {playing ? "live" : "paused"}
          </span>
        </div>
        <Stat label="t" value={time.toFixed(2)} unit="a.u." />
      </div>
    );
  }

  return (
    <div className="flex items-center gap-5">
      {/* Playing pulse */}
      <div className="flex items-center gap-1.5">
        <span
          className="w-1.5 h-1.5 rounded-full"
          style={{
            background: playing ? "#00ffcc" : "rgba(255,255,255,0.2)",
            boxShadow:  playing ? "0 0 6px #00ffcc" : "none",
            animation:  playing ? "pulse 1.2s ease-in-out infinite" : "none",
          }}
        />
        <span
          className="text-[9px] font-mono uppercase tracking-widest"
          style={{ color: playing ? "#00ffcc" : "rgba(255,255,255,0.25)" }}
        >
          {playing ? "live" : "paused"}
        </span>
      </div>

      <div className="w-px h-5" style={{ background: "rgba(255,255,255,0.07)" }} />
      <Stat label="t" value={time.toFixed(2)} unit="a.u." />
      <div className="w-px h-5" style={{ background: "rgba(255,255,255,0.07)" }} />
      <div
        title="⟨E⟩ = ⟨V⟩/2 (virial theorem, valid for near-stationary states)"
        style={{ cursor: "help" }}
      >
        <Stat label="⟨E⟩" value={latestEnergy.toFixed(4)} unit="Ha" color="#1e90ff" />
      </div>
      <div className="w-px h-5" style={{ background: "rgba(255,255,255,0.07)" }} />
      <Stat
        label="‖ψ‖²"
        value={latestNorm.toFixed(4)}
        unit=""
        color={Math.abs(latestNorm - 1) > 0.02 ? "#ff8c00" : "rgba(255,255,255,0.65)"}
      />
      <div className="w-px h-5" style={{ background: "rgba(255,255,255,0.07)" }} />
      <Stat label="⟨z⟩" value={latestDipole.toFixed(3)} unit="a₀" color="#00ffcc" />
    </div>
  );
}
