"use client";

import { Html } from "@react-three/drei";
import * as THREE from "three";
import { ELEMENTS } from "@/lib/periodicTableData";

interface Props {
  hoveredZ: number | null;
  worldPos: THREE.Vector3 | null;
}

export function HoverTooltip({ hoveredZ, worldPos }: Props) {
  if (!hoveredZ || !worldPos) return null;

  const el = ELEMENTS.find((e) => e.Z === hoveredZ);
  if (!el) return null;

  return (
    <Html
      position={[worldPos.x, worldPos.y + 0.9, worldPos.z + 0.2]}
      center
      style={{ pointerEvents: "none" }}
    >
      <div
        style={{
          background: "rgba(2, 4, 8, 0.85)",
          backdropFilter: "blur(12px)",
          WebkitBackdropFilter: "blur(12px)",
          border: "1px solid rgba(255,255,255,0.10)",
          borderRadius: "8px",
          padding: "8px 14px",
          color: "rgba(255,255,255,0.85)",
          fontFamily: "Inter, system-ui, sans-serif",
          fontSize: "12px",
          whiteSpace: "nowrap",
          textAlign: "center",
          lineHeight: 1.5,
          minWidth: "140px",
          userSelect: "none",
        }}
      >
        <div
          style={{
            fontSize: "18px",
            fontWeight: 700,
            color: el.interactive ? "#4db8ff" : "rgba(255,255,255,0.9)",
            letterSpacing: "0.04em",
          }}
        >
          {el.symbol}
        </div>
        <div style={{ fontSize: "11px", color: "rgba(255,255,255,0.55)", marginBottom: 2 }}>
          Z = {el.Z} · {el.name}
        </div>
        {el.interactive ? (
          <div style={{ fontSize: "11px", color: "#4db8ff", fontWeight: 600 }}>
            Click to explore
          </div>
        ) : (
          <div style={{ fontSize: "10px", color: "rgba(255,255,255,0.35)", fontStyle: "italic" }}>
            Multi-electron compute
            <br />
            in development
          </div>
        )}
      </div>
    </Html>
  );
}
