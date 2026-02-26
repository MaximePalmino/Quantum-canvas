"use client";

import { useRef, useState, useCallback, Suspense } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { OrbitControls, Text } from "@react-three/drei";
import * as THREE from "three";
import { PeriodicGrid } from "./PeriodicGrid";
import { HoverTooltip } from "./HoverTooltip";
import { StarField } from "./StarField";
import { useDiveTransition } from "./DiveTransition";
import { ELEMENTS, tilePosition } from "@/lib/periodicTableData";
import { usePageTransition } from "@/hooks/usePageTransition";

// ── Element symbol labels ────────────────────────────────────────────────────
function ElementLabels() {
  const TILE_SIZE = 1.0;
  const TILE_GAP  = 0.18;
  const STEP      = TILE_SIZE + TILE_GAP;
  const cols = 18;
  const rows = 9;
  const totalW = cols * STEP;
  const totalH = rows * STEP;

  return (
    <>
      {ELEMENTS.map((el) => {
        const [col, row] = tilePosition(el);
        const x = col * STEP - totalW / 2 + STEP / 2;
        const yOffset = row >= 7 ? 0.8 : 0;
        const y = -(row * STEP - totalH / 2 + STEP / 2) - yOffset;
        return (
          <group key={el.Z} position={[x, y, 0.08]}>
            <Text
              fontSize={el.symbol.length > 2 ? 0.22 : 0.28}
              color={el.interactive ? "#4db8ff" : "rgba(255,255,255,0.75)"}
              anchorX="center"
              anchorY="middle"
              font={undefined}
              renderOrder={1}
            >
              {el.symbol}
            </Text>
            <Text
              position={[0, -0.22, 0]}
              fontSize={0.13}
              color="rgba(255,255,255,0.35)"
              anchorX="center"
              anchorY="middle"
              renderOrder={1}
            >
              {el.Z}
            </Text>
          </group>
        );
      })}
    </>
  );
}

// ── Inner scene — needs useThree for dive transition ────────────────────────
function Scene() {
  const [hoveredZ, setHoveredZ] = useState<number | null>(null);
  const [hoveredPos, setHoveredPos] = useState<THREE.Vector3 | null>(null);
  const [particlesActive, setParticlesActive] = useState(false);
  const [particleOrigin, setParticleOrigin] = useState(new THREE.Vector3());
  const { dive } = useDiveTransition();

  const handleHover = useCallback((z: number | null, pos?: THREE.Vector3) => {
    setHoveredZ(z);
    setHoveredPos(pos ?? null);
    document.body.style.cursor = z !== null
      ? (ELEMENTS.find(e => e.Z === z)?.interactive ? "pointer" : "default")
      : "default";
  }, []);

  const handleClickH = useCallback((worldPos: THREE.Vector3) => {
    setParticleOrigin(worldPos.clone());
    setParticlesActive(true);
    dive(worldPos);
  }, [dive]);

  return (
    <>
      {/* Lighting */}
      <ambientLight intensity={0.4} />
      <pointLight position={[0, 20, 20]} intensity={1.2} color="#4080ff" />
      <pointLight position={[-20, -10, 10]} intensity={0.6} color="#ff4060" />
      <directionalLight position={[10, 10, 5]} intensity={0.5} />

      {/* Background stars */}
      <StarField />

      {/* Periodic table tiles */}
      <PeriodicGrid
        hoveredZ={hoveredZ}
        onHover={handleHover}
        onClickH={handleClickH}
      />

      {/* Symbol labels */}
      <Suspense fallback={null}>
        <ElementLabels />
      </Suspense>

      {/* Hover tooltip */}
      <HoverTooltip hoveredZ={hoveredZ} worldPos={hoveredPos} />

      {/* Camera controls */}
      <OrbitControls
        enablePan
        enableZoom
        enableRotate
        minDistance={5}
        maxDistance={80}
        maxPolarAngle={Math.PI * 0.65}
        target={[0, 0, 0]}
      />
    </>
  );
}

// ── Header overlay ───────────────────────────────────────────────────────────
function HeaderOverlay({ onNav }: { onNav: (href: string) => void }) {
  return (
    <div
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        padding: "32px 40px 0",
        pointerEvents: "none",
        zIndex: 10,
      }}
    >
      <h1
        style={{
          fontFamily: "Inter, system-ui, sans-serif",
          fontSize: "clamp(24px, 3vw, 40px)",
          fontWeight: 800,
          color: "rgba(255,255,255,0.92)",
          letterSpacing: "-0.02em",
          margin: 0,
          lineHeight: 1.1,
        }}
      >
        Quantum Canvas
      </h1>
      <p
        style={{
          fontFamily: "Inter, system-ui, sans-serif",
          fontSize: "clamp(12px, 1.4vw, 16px)",
          color: "rgba(255,255,255,0.38)",
          marginTop: 8,
          fontWeight: 400,
          letterSpacing: "0.04em",
          textTransform: "uppercase",
        }}
      >
        Real-time quantum mechanics engine
      </p>
      <p
        style={{
          fontFamily: "Inter, system-ui, sans-serif",
          fontSize: "clamp(11px, 1.1vw, 13px)",
          color: "rgba(30,144,255,0.7)",
          marginTop: 20,
          fontWeight: 500,
        }}
      >
        Click{" "}
        <span
          style={{
            color: "#4db8ff",
            fontWeight: 700,
            fontStyle: "italic",
          }}
        >
          H
        </span>{" "}
        to dive into hydrogen
      </p>

      {/* Mode nav pills */}
      <div
        style={{
          display: "flex",
          gap: 10,
          marginTop: 20,
          pointerEvents: "auto",
        }}
      >
        <button
          onClick={() => onNav("/atom/hydrogen")}
          style={{
            fontFamily: "Inter, system-ui, sans-serif",
            fontSize: 12,
            fontWeight: 600,
            letterSpacing: "0.06em",
            textTransform: "uppercase",
            padding: "7px 18px",
            borderRadius: 99,
            border: "1px solid rgba(30,144,255,0.4)",
            background: "rgba(30,144,255,0.12)",
            color: "#4db8ff",
            cursor: "pointer",
            transition: "all 0.18s ease",
          }}
          onMouseEnter={e => {
            (e.currentTarget as HTMLButtonElement).style.background = "rgba(30,144,255,0.25)";
            (e.currentTarget as HTMLButtonElement).style.borderColor = "rgba(30,144,255,0.7)";
          }}
          onMouseLeave={e => {
            (e.currentTarget as HTMLButtonElement).style.background = "rgba(30,144,255,0.12)";
            (e.currentTarget as HTMLButtonElement).style.borderColor = "rgba(30,144,255,0.4)";
          }}
        >
          Education
        </button>
        <button
          onClick={() => onNav("/fun")}
          style={{
            fontFamily: "Inter, system-ui, sans-serif",
            fontSize: 12,
            fontWeight: 600,
            letterSpacing: "0.06em",
            textTransform: "uppercase",
            padding: "7px 18px",
            borderRadius: 99,
            border: "1px solid rgba(160,80,255,0.4)",
            background: "rgba(120,60,200,0.12)",
            color: "#c084fc",
            cursor: "pointer",
            transition: "all 0.18s ease",
          }}
          onMouseEnter={e => {
            (e.currentTarget as HTMLButtonElement).style.background = "rgba(120,60,200,0.28)";
            (e.currentTarget as HTMLButtonElement).style.borderColor = "rgba(160,80,255,0.7)";
          }}
          onMouseLeave={e => {
            (e.currentTarget as HTMLButtonElement).style.background = "rgba(120,60,200,0.12)";
            (e.currentTarget as HTMLButtonElement).style.borderColor = "rgba(160,80,255,0.4)";
          }}
        >
          Fun Mode
        </button>
      </div>
    </div>
  );
}

// ── Root export ──────────────────────────────────────────────────────────────
export default function PeriodicTableScene() {
  const { navigateTo } = usePageTransition();
  return (
    <div style={{ width: "100%", height: "100%", position: "relative", background: "#020408" }}>
      <HeaderOverlay onNav={navigateTo} />
      <Canvas
        camera={{ position: [0, 0, 32], fov: 50, near: 0.1, far: 500 }}
        gl={{
          antialias: true,
          alpha: false,
          powerPreference: "high-performance",
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.2,
        }}
        style={{ background: "#020408" }}
      >
        <fog attach="fog" args={["#020408", 60, 200]} />
        <Scene />
      </Canvas>
    </div>
  );
}
