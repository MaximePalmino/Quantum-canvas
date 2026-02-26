"use client";

/**
 * FunWorkspace/index.tsx
 *
 * Full-screen Three.js canvas — audio-reactive hydrogen orbital cloud.
 * Includes a collapsible settings panel (right side).
 *
 * Features:
 *   - Multiple simultaneous orbital instances (1–4), each independent
 *   - Auto-switch or manual orbital selection
 *   - Master sensitivity + beat threshold controls
 *   - Color presets + full HSL sliders + hue-range window
 *   - Zero-stale-closure audio: sample() called directly in RAF
 */

import { useCallback, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { usePageTransition }     from "@/hooks/usePageTransition";
import { useAudioEngine }        from "@/hooks/useAudioEngine";
import { useFunSettings, ALL_FUN_ORBITALS, COLOR_PRESETS } from "@/hooks/useFunSettings";
import type { ColorPresetName }  from "@/hooks/useFunSettings";
import { createScene }           from "@/components/canvas/QuantumWorkspace/SceneSetup";
import type { SceneBundle }      from "@/components/canvas/QuantumWorkspace/SceneSetup";
import { FunWavefunctionObject } from "./FunWavefunctionObject";
import { ORBITAL_STATES }        from "@/lib/analyticalWavefunctions";
import type { OrbitalState }     from "@/lib/analyticalWavefunctions";
import { ORBITAL_STATE_INDEX }   from "@/lib/wavefunctionObjectConstants";

// Click-burst half-life (seconds)
const BURST_HALF_LIFE = 0.7;

// Continuous spin speed (radians/second) — idle slow, speeds up with bass
const SPIN_BASE  = 0.22;   // ~0.22 rad/s ≈ one full rotation every ~28 s
const SPIN_BOOST = 1.2;    // max extra rad/s at full bass

// Distortion system
// On a strong beat, fire a radial shockwave that distorts the sample point
// inside the raymarcher.  Decays over DISTORT_LIFE seconds, no extra meshes.
const DISTORT_TRIGGER = 0.75;   // impulse threshold to fire
const DISTORT_LIFE    = 1.4;    // seconds to fully decay
const DISTORT_MIN_GAP = 0.9;    // debounce

// ── Orbital label lookup ──────────────────────────────────────────────────────
function orbLabel(id: OrbitalState): string {
  return ORBITAL_STATES.find(o => o.id === id)?.label ?? id;
}

// ── Settings panel ────────────────────────────────────────────────────────────

const PANEL_STYLE: React.CSSProperties = {
  position: "absolute",
  top: 0,
  right: 0,
  bottom: 0,
  width: 280,
  background: "rgba(4,6,18,0.92)",
  backdropFilter: "blur(12px)",
  borderLeft: "1px solid rgba(255,255,255,0.07)",
  zIndex: 20,
  overflowY: "auto",
  padding: "20px 18px",
  display: "flex",
  flexDirection: "column",
  gap: 20,
  fontFamily: "Inter, system-ui, sans-serif",
  color: "rgba(255,255,255,0.78)",
};

const SECTION_LABEL: React.CSSProperties = {
  fontSize: 9,
  fontWeight: 700,
  letterSpacing: "0.14em",
  textTransform: "uppercase",
  color: "rgba(192,132,252,0.65)",
  marginBottom: 10,
};

const ROW: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  marginBottom: 8,
};

const LABEL_SM: React.CSSProperties = { fontSize: 11, color: "rgba(255,255,255,0.55)" };
const VALUE_SM: React.CSSProperties = { fontSize: 11, color: "rgba(255,255,255,0.38)", minWidth: 32, textAlign: "right" };

function Slider({
  label, min, max, step = 0.01, value, onChange, fmt,
}: {
  label: string; min: number; max: number; step?: number;
  value: number; onChange: (v: number) => void; fmt?: (v: number) => string;
}) {
  return (
    <div style={{ marginBottom: 10 }}>
      <div style={ROW}>
        <span style={LABEL_SM}>{label}</span>
        <span style={VALUE_SM}>{fmt ? fmt(value) : value.toFixed(2)}</span>
      </div>
      <input
        type="range" min={min} max={max} step={step} value={value}
        onChange={e => onChange(Number(e.target.value))}
        style={{ width: "100%", accentColor: "rgba(192,132,252,0.85)", cursor: "pointer" }}
      />
    </div>
  );
}

function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <div style={{ ...ROW, marginBottom: 6 }}>
      <span style={{ fontSize: 12 }}>{label}</span>
      <button
        onClick={() => onChange(!value)}
        style={{
          fontSize: 11, fontWeight: 600,
          padding: "3px 12px", borderRadius: 99,
          border: value ? "1px solid rgba(192,132,252,0.7)" : "1px solid rgba(255,255,255,0.15)",
          background: value ? "rgba(120,60,200,0.35)" : "rgba(255,255,255,0.05)",
          color: value ? "#e8d0ff" : "rgba(255,255,255,0.40)",
          cursor: "pointer",
        }}
      >
        {value ? "ON" : "OFF"}
      </button>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

export default function FunWorkspace() {
  const canvasRef  = useRef<HTMLCanvasElement>(null);
  const sceneRef   = useRef<SceneBundle | null>(null);
  const wfsRef     = useRef<FunWavefunctionObject[]>([]);  // one per active orbital slot
  const rafRef     = useRef<number>(0);
  const startRef   = useRef<number>(0);
  const lastRef    = useRef<number>(0);
  const inited     = useRef(false);

  // Per-render-loop refs
  const mouseRef       = useRef<[number, number]>([0, 0]);
  const clickBurstRef  = useRef(0);
  const simTimeRef     = useRef(0);
  const slotIdxRef     = useRef(0);
  const autoTimerRef   = useRef(0);
  const spinAngleRef   = useRef(0);   // accumulated Y-rotation in radians

  // Distortion
  const distortRef     = useRef(0);          // current distort amplitude [0,1]
  const lastDistortTime = useRef(-99);

  // Audio smoothing refs
  const smoothBass      = useRef(0);
  const smoothMid       = useRef(0);
  const smoothTreble    = useRef(0);
  const beatThresh      = useRef(0.05);
  const beatImpulse     = useRef(0);
  const lastBeatFrame   = useRef(-20);
  const frameCount      = useRef(0);
  const hueAccum        = useRef(0);

  // UI bass (throttled) for button glow
  const uiBassRef       = useRef(0);
  const [uiBass, setUiBass] = useState(0);

  const [panelOpen, setPanelOpen]   = useState(false);
  const [slotIdx, setSlotIdx]       = useState(0);  // React state for bottom picker
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Track fullscreen state via browser event
  useEffect(() => {
    const onFsChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {/* ignore denial */});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  }, []);

  const audio    = useAudioEngine();
  const { settings, settingsRef, setSettings, setColor, applyPreset, toggleOrbital } = useFunSettings();
  const { revealPage, navigateTo } = usePageTransition();

  // ── Build/rebuild Three.js orbital objects when count changes ──────────────
  const rebuildOrbitals = useCallback((
    scene: THREE.Scene,
    activeOrbitals: OrbitalState[],
  ) => {
    // Dispose old main orbitals
    wfsRef.current.forEach(wf => {
      scene.remove(wf.mesh);
      wf.dispose();
    });

    if (activeOrbitals.length === 0) { wfsRef.current = []; return; }

    const wf = new FunWavefunctionObject();
    const stateId = activeOrbitals[slotIdxRef.current % activeOrbitals.length];
    wf.updateUniforms({ state: ORBITAL_STATE_INDEX[stateId] ?? 3 });
    wf.mesh.position.set(0, 0, 0);
    scene.add(wf.mesh);
    wfsRef.current = [wf];
  }, []);

  // ── Init scene ─────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!canvasRef.current || inited.current) return;
    inited.current = true;

    async function init() {
      const bundle = await createScene(canvasRef.current!);
      sceneRef.current = bundle;
      const { renderer, scene, camera, controls } = bundle;

      controls.enabled = false;
      scene.fog = new THREE.FogExp2(0x000408, 0.003);

      // Build initial orbital objects
      const s0 = settingsRef.current;
      rebuildOrbitals(scene, s0.activeOrbitals);

      startRef.current = performance.now();
      lastRef.current  = performance.now();

      function frame() {
        rafRef.current = requestAnimationFrame(frame);

        const now   = performance.now();
        const dtSec = Math.min((now - lastRef.current) / 1000, 0.05);
        lastRef.current = now;
        frameCount.current++;

        const cfg = settingsRef.current;  // always fresh
        const sens = cfg.sensitivity;

        // Advance sim time
        simTimeRef.current += dtSec * 0.55;

        // Decay click burst
        clickBurstRef.current *= Math.pow(0.5, dtSec / BURST_HALF_LIFE);

        // Auto-switch orbital slot
        autoTimerRef.current += dtSec;
        if (cfg.autoSwitch && autoTimerRef.current > 10.0) {
          autoTimerRef.current = 0;
          const nextSlot = (slotIdxRef.current + 1) % cfg.activeOrbitals.length;
          slotIdxRef.current = nextSlot;
          setSlotIdx(nextSlot);
          if (wfsRef.current.length >= 1 && cfg.activeOrbitals.length > 0) {
            const sid = cfg.activeOrbitals[nextSlot];
            wfsRef.current[0]?.updateUniforms({ state: ORBITAL_STATE_INDEX[sid] ?? 3 });
          }
        }

        // ── Sample audio ──────────────────────────────────────────────────────
        const raw = audio.sample();
        const rb = Math.min(raw.bass   * sens, 1.0);
        const rm = Math.min(raw.mid    * sens, 1.0);
        const rt = Math.min(raw.treble * sens, 1.0);

        const alphaB = rb > smoothBass.current   ? 0.45 : 0.06;
        const alphaM = rm > smoothMid.current    ? 0.45 : 0.06;
        const alphaT = rt > smoothTreble.current ? 0.45 : 0.06;
        smoothBass.current   += alphaB * (rb - smoothBass.current);
        smoothMid.current    += alphaM * (rm - smoothMid.current);
        smoothTreble.current += alphaT * (rt - smoothTreble.current);

        // Beat detection
        beatThresh.current = beatThresh.current * 0.88 + rb * 0.12;
        const isBeat = (
          rb > beatThresh.current * cfg.beatThreshMult &&
          rb > 0.06 &&
          frameCount.current - lastBeatFrame.current > 12
        );
        if (isBeat) {
          beatImpulse.current = 1.0;
          lastBeatFrame.current = frameCount.current;
        } else {
          beatImpulse.current *= 0.87;
        }

        // Hue accumulation
        hueAccum.current = (hueAccum.current + (10.0 + smoothMid.current * 110.0) * dtSec) % 360;

        // Combined impulse
        const impulse = Math.max(clickBurstRef.current, beatImpulse.current);

        // ── Continuous spin ───────────────────────────────────────────────────
        // Base speed + bass boost; the spin angle is passed to the shader
        // so the orbital cloud rotates on its Y axis continuously.
        spinAngleRef.current += (SPIN_BASE + smoothBass.current * SPIN_BOOST) * dtSec;

        // ── Distortion burst on strong beat ──────────────────────────────────
        // Fire a shockwave distortion inside the shader on beat; decays smoothly.
        if (
          impulse > DISTORT_TRIGGER &&
          simTimeRef.current - lastDistortTime.current > DISTORT_MIN_GAP
        ) {
          lastDistortTime.current = simTimeRef.current;
          distortRef.current = 1.0;
        }
        // Exponential decay
        distortRef.current *= Math.pow(0.5, dtSec / (DISTORT_LIFE * 0.5));
        if (distortRef.current < 0.002) distortRef.current = 0;

        // UI bass throttle
        if (frameCount.current % 4 === 0) {
          const nb = smoothBass.current;
          if (Math.abs(nb - uiBassRef.current) > 0.01) {
            uiBassRef.current = nb;
            setUiBass(nb);
          }
        }

        // ── Push uniforms to main orbital(s) ─────────────────────────────────
        const colorCfg = cfg.color;
        wfsRef.current.forEach(wf => {
          wf.updateUniforms({
            time:          simTimeRef.current,
            audioBass:     smoothBass.current,
            audioMid:      smoothMid.current,
            audioTreble:   smoothTreble.current,
            beatImpulse:   impulse,
            mouseXY:       mouseRef.current,
            spinAngle:     spinAngleRef.current,
            hueOffset:     hueAccum.current,
            lightnessBump: impulse,
            hueMin:        colorCfg.hueMin,
            hueRange:      colorCfg.hueRange,
            satBase:       colorCfg.satBase,
            satBoost:      colorCfg.satBoost,
            lightnessBase: colorCfg.lightnessBase,
            distort:       distortRef.current,
          });
        });

        controls.update();
        renderer.render(scene, camera);
      }
      frame();
      revealPage();
    }

    init().catch(err => {
      console.error("[FunWorkspace] init error:", err);
      revealPage();
    });

    return () => {
      cancelAnimationFrame(rafRef.current);
      wfsRef.current.forEach(wf => wf.dispose());
      sceneRef.current?.dispose();
      audio.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Mouse / touch ──────────────────────────────────────────────────────────
  const onMouseMove = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = (e.target as HTMLCanvasElement).getBoundingClientRect();
    mouseRef.current = [
      ((e.clientX - rect.left) / rect.width)  * 2 - 1,
     -((e.clientY - rect.top)  / rect.height) * 2 + 1,
    ];
  }, []);
  const onCanvasClick  = useCallback(() => { clickBurstRef.current = Math.min(clickBurstRef.current + 0.9, 1.0); }, []);
  const onTouchMove    = useCallback((e: React.TouchEvent<HTMLCanvasElement>) => {
    const t = e.touches[0];
    const rect = (e.target as HTMLCanvasElement).getBoundingClientRect();
    mouseRef.current = [
      ((t.clientX - rect.left) / rect.width)  * 2 - 1,
     -((t.clientY - rect.top)  / rect.height) * 2 + 1,
    ];
  }, []);
  const onTouchStart = useCallback(() => { clickBurstRef.current = Math.min(clickBurstRef.current + 0.9, 1.0); }, []);

  // ── Manual orbital switch (bottom picker) ──────────────────────────────────
  const switchToOrbital = useCallback((orbital: OrbitalState) => {
    const idx = settings.activeOrbitals.indexOf(orbital);
    if (idx < 0) return;
    slotIdxRef.current = idx;
    setSlotIdx(idx);
    autoTimerRef.current = 0;
    if (wfsRef.current.length === 1) {
      wfsRef.current[0]?.updateUniforms({ state: ORBITAL_STATE_INDEX[orbital] ?? 3 });
    }
  }, [settings.activeOrbitals]);

  // ── Rebuild when active orbitals change ────────────────────────────────────
  const prevOrbitalsRef = useRef<OrbitalState[]>(settings.activeOrbitals);
  useEffect(() => {
    if (!sceneRef.current) return;
    const prev = prevOrbitalsRef.current;
    const next = settings.activeOrbitals;
    if (prev.length === next.length && prev.every((o, i) => o === next[i])) return;
    prevOrbitalsRef.current = next;
    rebuildOrbitals(sceneRef.current.scene, next);
  }, [settings.activeOrbitals, rebuildOrbitals]);

  // ── Derived UI values ──────────────────────────────────────────────────────
  const micActive  = audio.active;
  const bassLevel  = uiBass;
  const activeOrb  = settings.activeOrbitals[slotIdx] ?? settings.activeOrbitals[0];

  return (
    <div style={{ width: "100%", height: "100%", position: "relative", background: "#000408", overflow: "hidden" }}>

      {/* Canvas */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full"
        style={{ display: "block", cursor: "crosshair" }}
        onMouseMove={onMouseMove}
        onClick={onCanvasClick}
        onTouchMove={onTouchMove}
        onTouchStart={onTouchStart}
      />

      {/* ── Top bar ──────────────────────────────────────────────────────────── */}
      <div style={{
        position: "absolute", top: 0, left: 0, right: 0,
        padding: "24px 36px",
        pointerEvents: "none",
        zIndex: 10,
        display: "flex",
        justifyContent: "space-between",
        alignItems: "flex-start",
      }}>
        <div>
          <h1 style={{
            fontFamily: "Inter, system-ui, sans-serif",
            fontSize: "clamp(18px, 2.2vw, 30px)",
            fontWeight: 800,
            color: "rgba(255,255,255,0.85)",
            letterSpacing: "-0.02em",
            margin: 0, lineHeight: 1.1,
          }}>
            Quantum Canvas
          </h1>
          <p style={{
            fontFamily: "Inter, system-ui, sans-serif",
            fontSize: 11,
            color: "rgba(192,132,252,0.65)",
            marginTop: 5, fontWeight: 500,
            letterSpacing: "0.10em",
            textTransform: "uppercase",
          }}>
            Fun Mode — click to burst · drag to tilt · mic to react
          </p>
        </div>

        <div style={{ display: "flex", gap: 8, pointerEvents: "auto" }}>
          {/* Fullscreen toggle */}
          <button
            onClick={toggleFullscreen}
            title={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
            style={{
              fontFamily: "Inter, system-ui, sans-serif",
              fontSize: 16, lineHeight: 1,
              color: isFullscreen ? "rgba(192,132,252,0.90)" : "rgba(255,255,255,0.45)",
              background: isFullscreen ? "rgba(120,60,200,0.22)" : "transparent",
              border: isFullscreen ? "1px solid rgba(192,132,252,0.40)" : "1px solid rgba(255,255,255,0.12)",
              borderRadius: 99,
              width: 36, height: 36,
              cursor: "pointer",
              display: "flex", alignItems: "center", justifyContent: "center",
            }}
          >
            {isFullscreen ? "⊠" : "⛶"}
          </button>

          {/* Settings toggle */}
          <button
            onClick={() => setPanelOpen(o => !o)}
            title="Settings"
            style={{
              fontFamily: "Inter, system-ui, sans-serif",
              fontSize: 18, lineHeight: 1,
              color: panelOpen ? "rgba(192,132,252,0.90)" : "rgba(255,255,255,0.45)",
              background: panelOpen ? "rgba(120,60,200,0.22)" : "transparent",
              border: panelOpen ? "1px solid rgba(192,132,252,0.40)" : "1px solid rgba(255,255,255,0.12)",
              borderRadius: 99,
              width: 36, height: 36,
              cursor: "pointer",
              display: "flex", alignItems: "center", justifyContent: "center",
            }}
          >
            ⚙
          </button>

          <button
            onClick={() => navigateTo("/atom/hydrogen")}
            style={{
              fontFamily: "Inter, system-ui, sans-serif",
              fontSize: 11, fontWeight: 600,
              color: "rgba(77,184,255,0.65)",
              background: "transparent",
              border: "1px solid rgba(30,144,255,0.25)",
              borderRadius: 99,
              padding: "6px 16px",
              cursor: "pointer",
              letterSpacing: "0.06em",
              textTransform: "uppercase",
            }}
          >
            Education
          </button>
        </div>
      </div>

      {/* ── Bottom HUD ───────────────────────────────────────────────────────── */}
      <div
        className="absolute bottom-0 left-0 right-0"
        style={{
          padding: "20px 28px",
          background: "linear-gradient(to top, rgba(0,2,8,0.90) 0%, transparent 100%)",
          pointerEvents: "none",
          zIndex: 10,
          display: "flex",
          alignItems: "center",
          gap: 12,
        }}
      >
        {/* Back */}
        <button
          onClick={() => navigateTo("/")}
          style={{
            pointerEvents: "auto",
            fontFamily: "Inter, system-ui, sans-serif",
            fontSize: 11, fontWeight: 600,
            color: "rgba(255,255,255,0.38)",
            background: "transparent",
            border: "1px solid rgba(255,255,255,0.10)",
            borderRadius: 99,
            padding: "6px 14px",
            cursor: "pointer",
            letterSpacing: "0.06em",
            textTransform: "uppercase",
          }}
        >
          Back
        </button>

        {/* Active orbital picker — only shows orbitals that are enabled */}
        <div style={{ pointerEvents: "auto", display: "flex", gap: 6, flex: 1, justifyContent: "center", flexWrap: "wrap" }}>
          {settings.activeOrbitals.map((sid) => {
            const isActive = sid === activeOrb;
            return (
              <button
                key={sid}
                onClick={() => switchToOrbital(sid)}
                style={{
                  fontFamily: "Inter, system-ui, sans-serif",
                  fontSize: 11, fontWeight: 600,
                  padding: "5px 13px",
                  borderRadius: 99,
                  border: isActive
                    ? "1px solid rgba(192,132,252,0.75)"
                    : "1px solid rgba(255,255,255,0.09)",
                  background: isActive
                    ? "rgba(120,60,200,0.38)"
                    : "rgba(255,255,255,0.04)",
                  color: isActive ? "#e8d0ff" : "rgba(255,255,255,0.40)",
                  cursor: "pointer",
                  transition: "all 0.15s",
                }}
              >
                {orbLabel(sid)}
              </button>
            );
          })}
        </div>

        {/* Mic toggle */}
        <div style={{ pointerEvents: "auto" }}>
          <button
            onClick={() => (micActive ? audio.stop() : audio.start())}
            style={{
              fontFamily: "Inter, system-ui, sans-serif",
              fontSize: 12, fontWeight: 700,
              letterSpacing: "0.06em",
              textTransform: "uppercase",
              padding: "8px 22px",
              borderRadius: 99,
              border: micActive
                ? "1px solid rgba(192,132,252,0.80)"
                : "1px solid rgba(255,255,255,0.16)",
              background: micActive
                ? `rgba(120,60,200,${0.35 + bassLevel * 0.45})`
                : "rgba(255,255,255,0.05)",
              color: micActive ? "#f0e0ff" : "rgba(255,255,255,0.50)",
              cursor: "pointer",
              transition: "background 0.08s, box-shadow 0.08s",
              boxShadow: micActive
                ? `0 0 ${14 + bassLevel * 22}px rgba(160,80,255,${0.30 + bassLevel * 0.50})`
                : "none",
              minWidth: 100,
            }}
          >
            {micActive ? "Mic Live" : "Enable Mic"}
          </button>
        </div>
      </div>

      {/* ── Settings panel ───────────────────────────────────────────────────── */}
      {panelOpen && (
        <div style={PANEL_STYLE}>

          {/* Header */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: 13, fontWeight: 700, letterSpacing: "0.04em" }}>Settings</span>
            <button
              onClick={() => setPanelOpen(false)}
              style={{ background: "none", border: "none", color: "rgba(255,255,255,0.40)", fontSize: 18, cursor: "pointer", lineHeight: 1 }}
            >
              ✕
            </button>
          </div>

          {/* ── Sensitivity ─────────────────────────────────────────────────── */}
          <div>
            <div style={SECTION_LABEL}>Audio Sensitivity</div>
            <Slider
              label="Master sensitivity"
              min={0.1} max={3.0} step={0.05}
              value={settings.sensitivity}
              onChange={v => setSettings({ sensitivity: v })}
              fmt={v => `×${v.toFixed(2)}`}
            />
            <Slider
              label="Beat threshold"
              min={1.1} max={3.0} step={0.05}
              value={settings.beatThreshMult}
              onChange={v => setSettings({ beatThreshMult: v })}
              fmt={v => `×${v.toFixed(2)}`}
            />
          </div>

          {/* ── Orbitals ─────────────────────────────────────────────────────── */}
          <div>
            <div style={SECTION_LABEL}>Orbitals</div>
            <Toggle
              label="Auto-switch"
              value={settings.autoSwitch}
              onChange={v => setSettings({ autoSwitch: v })}
            />
            <div style={{ marginTop: 10 }}>
              <div style={{ ...LABEL_SM, marginBottom: 8 }}>Active orbitals</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                {ALL_FUN_ORBITALS.map(orb => {
                  const on = settings.activeOrbitals.includes(orb);
                  return (
                    <button
                      key={orb}
                      onClick={() => toggleOrbital(orb)}
                      style={{
                        fontSize: 11, fontWeight: 600,
                        padding: "4px 11px", borderRadius: 99,
                        border: on
                          ? "1px solid rgba(192,132,252,0.70)"
                          : "1px solid rgba(255,255,255,0.10)",
                        background: on
                          ? "rgba(120,60,200,0.32)"
                          : "rgba(255,255,255,0.04)",
                        color: on ? "#e8d0ff" : "rgba(255,255,255,0.35)",
                        cursor: "pointer",
                        transition: "all 0.12s",
                      }}
                    >
                      {orbLabel(orb)}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* ── Color ────────────────────────────────────────────────────────── */}
          <div>
            <div style={SECTION_LABEL}>Color</div>

            {/* Preset pills */}
            <div style={{ marginBottom: 14 }}>
              <div style={{ ...LABEL_SM, marginBottom: 7 }}>Preset</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                {(Object.keys(COLOR_PRESETS) as Exclude<ColorPresetName, "custom">[]).map(p => {
                  const active = settings.colorPreset === p;
                  return (
                    <button
                      key={p}
                      onClick={() => applyPreset(p)}
                      style={{
                        fontSize: 11, fontWeight: 600,
                        padding: "4px 12px", borderRadius: 99,
                        border: active
                          ? "1px solid rgba(192,132,252,0.75)"
                          : "1px solid rgba(255,255,255,0.10)",
                        background: active
                          ? "rgba(120,60,200,0.38)"
                          : "rgba(255,255,255,0.04)",
                        color: active ? "#e8d0ff" : "rgba(255,255,255,0.40)",
                        cursor: "pointer",
                        textTransform: "capitalize",
                        transition: "all 0.12s",
                      }}
                    >
                      {p}
                    </button>
                  );
                })}
                {settings.colorPreset === "custom" && (
                  <span style={{ fontSize: 10, color: "rgba(192,132,252,0.55)", alignSelf: "center", marginLeft: 4 }}>custom</span>
                )}
              </div>
            </div>

            {/* HSL sliders */}
            <Slider
              label="Hue start"
              min={0} max={359} step={1}
              value={settings.color.hueMin}
              onChange={v => setColor({ hueMin: v })}
              fmt={v => `${Math.round(v)}°`}
            />
            <Slider
              label="Hue range"
              min={0} max={360} step={1}
              value={settings.color.hueRange}
              onChange={v => setColor({ hueRange: v })}
              fmt={v => `${Math.round(v)}°`}
            />
            <Slider
              label="Saturation"
              min={0} max={1} step={0.01}
              value={settings.color.satBase}
              onChange={v => setColor({ satBase: v })}
            />
            <Slider
              label="Sat boost (audio)"
              min={0} max={1} step={0.01}
              value={settings.color.satBoost}
              onChange={v => setColor({ satBoost: v })}
            />
            <Slider
              label="Lightness"
              min={0.1} max={0.85} step={0.01}
              value={settings.color.lightnessBase}
              onChange={v => setColor({ lightnessBase: v })}
            />
          </div>

        </div>
      )}
    </div>
  );
}
