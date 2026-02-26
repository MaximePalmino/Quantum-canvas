"use client";

/**
 * ResonanceMarkers.tsx
 *
 * Tick marks shown over the laser frequency slider, one per resonant transition.
 * Parent container must have `position: relative`.
 */

import { useResonantFrequencies } from "@/hooks/useResonantFrequencies";

interface Props {
  /** Current slider value normalised to [0, 1] */
  valueFrac: number;
}

export default function ResonanceMarkers({ valueFrac }: Props) {
  const ticks = useResonantFrequencies();

  return (
    <div className="relative w-full h-4 mt-1">
      {ticks.map((tick) => {
        const active = Math.abs(tick.position - valueFrac) < 0.015;
        return (
          <div
            key={tick.label}
            className="absolute top-0 flex flex-col items-center"
            style={{ left: `${tick.position * 100}%`, transform: "translateX(-50%)" }}
          >
            {/* Tick line */}
            <div
              className="w-px h-2 transition-colors duration-150"
              style={{ background: active ? "#ffd700" : "rgba(255,255,255,0.25)" }}
            />
            {/* Label — only visible on hover or when close */}
            {active && (
              <span className="absolute top-3 text-[9px] whitespace-nowrap"
                    style={{ color: "#ffd700", fontFamily: "monospace" }}>
                {tick.label}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
