"use client";

/**
 * QuantumWorkspace/index.tsx
 *
 * Dashboard layout — atom canvas fills the center, narrow sidebars on left/right
 * never overlap the canvas and each scroll independently if content overflows.
 *
 *  ┌─────────────────────────────────────────────────────────────┐
 *  │ [top bar: state tabs · GPU badge · sim time]                │
 *  ├──────────┬──────────────────────────────────┬───────────────┤
 *  │ LEFT     │                                  │ RIGHT         │
 *  │ sidebar  │        3-D atom canvas           │ sidebar       │
 *  │ (scroll) │                                  │ (scroll)      │
 *  ├──────────┴──────────────────────────────────┴───────────────┤
 *  │ [bottom bar: sim HUD / observables]                         │
 *  └─────────────────────────────────────────────────────────────┘
 */

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { useSimulationStore } from "@/stores/simulationStore";
import { useLaserStore }      from "@/stores/laserStore";
import { useVizStore, hexToVec3, STATE_VIZ_OVERRIDES } from "@/stores/vizStore";
import { usePageTransition }  from "@/hooks/usePageTransition";
import { useObservables }     from "@/hooks/useObservables";
import { useWebGPUDetect }    from "@/components/canvas/shared/useWebGPURenderer";

import { createScene, acquireWebGPUDevice } from "./SceneSetup";
import type { SceneBundle }                 from "./SceneSetup";
import { WavefunctionObject }               from "./WavefunctionObject";
import { createNucleusGlow }                from "./NucleusGlow";
import { createStarField }                  from "./StarField";
import type { StarFieldObject }             from "./StarField";
import { LaserBeamObject }                  from "./LaserBeam";
import type { LaserBeamParams }             from "./LaserBeam";
import { PhotonEmitter }                    from "./PhotonEmitter";
import type { PhotonEmitterParams }         from "./PhotonEmitter";

import { TDSEStep }          from "@/gpu/TDSEStep";
import { ObservablesReader } from "@/gpu/ObservablesReader";
import { ORBITAL_STATE_INDEX } from "@/lib/wavefunctionObjectConstants";
import { DT, transitionFrequency } from "@/lib/constants";

// UI panels
import StateInitSection      from "@/components/ui/ControlPanel/StateInitSection";
import LaserSection          from "@/components/ui/ControlPanel/LaserSection";
import SimControls           from "@/components/ui/ControlPanel/SimControls";
import VizControlPanel       from "@/components/ui/ControlPanel/VizControlPanel";
import QuantumStateInfo      from "@/components/ui/QuantumStateInfo";
import SimStatusHUD          from "@/components/ui/SimStatusHUD";
import EnergyChart           from "@/components/ui/DataOverlays/EnergyChart";
import DipoleChart           from "@/components/ui/DataOverlays/DipoleChart";
import RadialProbabilityChart from "@/components/ui/DataOverlays/RadialProbabilityChart";
import EmissionSpectrum      from "@/components/ui/DataOverlays/EmissionSpectrum";
import WebGPUBadge           from "@/components/ui/WebGPUBadge";
import FallbackBanner        from "@/components/ui/FallbackBanner";

// Sidebar width in px
const SIDEBAR_W = 248;
const TOP_BAR_H = 44;
const BOTTOM_BAR_H = 48;

/** Section divider */
function Divider() {
  return <div className="w-full h-px" style={{ background: "rgba(255,255,255,0.06)" }} />;
}

/** Thin glassmorphic card */
function Card({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`glass rounded-2xl ${className}`}
      style={{ padding: "12px 14px" }}
    >
      {children}
    </div>
  );
}

/**
 * Spectral hue per orbital state — maps dominant emission wavelength → hue.
 * m≠0 states share the same n and therefore the same transition energy,
 * so they get the same hue as their m=0 counterpart.
 */
const SPECTRAL_HUE: Record<string, number> = {
  "1s":  275,
  "2s":  275,
  "2p0": 0,
  "2p1": 0,   // same n=2 transition energy as 2p0
  "3d0": 30,
  "3d1": 30,
  "3d2": 30,
  "4f0": 45,
  "4f1": 45,
};

/**
 * Resonant frequency (a.u.) for the laser-driven transition from each state
 * to its "next" target orbital (matches psiNext in the GLSL shader).
 *
 * Selection rules applied (Δl=±1):
 *   1s   → 2p   : ω = E(2)−E(1) = 0.375
 *   2s   → 3d   : ω = E(3)−E(2) (2-photon shortcut for vis)
 *   2p₀  → 1s   : ω = E(2)−E(1)
 *   2p±1 → 3d±1 : ω = E(3)−E(2)
 *   3d₀  → 4f₀  : ω = E(4)−E(3)
 *   3d±1 → 4f±1 : ω = E(4)−E(3)
 *   3d±2 → 4f±1 : ω = E(4)−E(3)  (approx)
 *   4f₀  → 3d₀  : ω = E(4)−E(3)
 *   4f±1 → 3d±1 : ω = E(4)−E(3)
 */
const OMEGA_RES: Record<string, number> = {
  "1s":  transitionFrequency(1, 2),
  "2s":  transitionFrequency(2, 3),
  "2p0": transitionFrequency(1, 2),
  "2p1": transitionFrequency(2, 3),
  "3d0": transitionFrequency(3, 4),
  "3d1": transitionFrequency(3, 4),
  "3d2": transitionFrequency(3, 4),
  "4f0": transitionFrequency(3, 4),
  "4f1": transitionFrequency(3, 4),
};

export default function QuantumWorkspace() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const caps      = useWebGPUDetect();

  const { stateLabel, vizMode, colorMode,
          setGpuReady, setWebgpuActive, webgpuActive,
          showLaser, showPhotons } = useSimulationStore();

  const vizParams = useVizStore();

  const { push: pushObs, clearHistory, history } = useObservables();
  const { revealPage }  = usePageTransition();

  const sceneRef   = useRef<SceneBundle | null>(null);
  const tdseRef    = useRef<TDSEStep | null>(null);
  const obsRef     = useRef<ObservablesReader | null>(null);
  const wfRef      = useRef<WavefunctionObject | null>(null);
  const starsRef   = useRef<StarFieldObject | null>(null);
  const laserRef   = useRef<LaserBeamObject | null>(null);
  const photonRef  = useRef<PhotonEmitter | null>(null);
  const rafRef     = useRef<number>(0);
  const startTime  = useRef<number>(0);
  const lastTime   = useRef<number>(0);
  const inited     = useRef(false);
  const stateLabelRef = useRef(stateLabel);

  // ── Init ───────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!caps.checked || !canvasRef.current || inited.current) return;
    inited.current = true;
    initWorkspace(canvasRef.current, caps.webgpu);

    return () => {
      cancelAnimationFrame(rafRef.current);
      tdseRef.current?.dispose();
      wfRef.current?.dispose();
      starsRef.current?.dispose();
      laserRef.current?.dispose();
      photonRef.current?.dispose();
      sceneRef.current?.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [caps.checked]);

  useEffect(() => {
    stateLabelRef.current = stateLabel;
    if (!tdseRef.current) return;
    tdseRef.current.reset(stateLabel);
    useLaserStore.getState().resetTime();
    clearHistory();
    wfRef.current?.updateUniforms({
      state:    ORBITAL_STATE_INDEX[stateLabel] ?? 0,
      omegaRes: OMEGA_RES[stateLabel] ?? transitionFrequency(1, 2),
    });
    // Apply per-state viz overrides (brightness / sigma / gamma)
    const overrides = STATE_VIZ_OVERRIDES[stateLabel];
    if (overrides) {
      const { setBrightness, setSigma, setGamma } = useVizStore.getState();
      if (overrides.brightness !== undefined) setBrightness(overrides.brightness);
      if (overrides.sigma      !== undefined) setSigma(overrides.sigma);
      if (overrides.gamma      !== undefined) setGamma(overrides.gamma);
    }
  }, [stateLabel]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    wfRef.current?.updateUniforms({
      colorMode: colorMode === "domain" ? 0 : 1,
      vizMode:   vizMode   === "3d-volume" ? 0 : 1,
    });
  }, [colorMode, vizMode]);

  // Sync all viz-store params to the wavefunction material whenever they change
  useEffect(() => {
    const wf = wfRef.current;
    if (!wf) return;
    const schemeIndex: Record<string, number> = {
      domain: 0, custom: 1, spectral: 2, density: 3, "phase-wheel": 4,
    };
    wf.updateUniforms({
      colorScheme:  schemeIndex[vizParams.colorScheme] ?? 0,
      colorPosReal: hexToVec3(vizParams.colorPosReal),
      colorNegReal: hexToVec3(vizParams.colorNegReal),
      colorPosImag: hexToVec3(vizParams.colorPosImag),
      colorNegImag: hexToVec3(vizParams.colorNegImag),
      spectralHue:  SPECTRAL_HUE[stateLabel] ?? 275,
      brightness:   vizParams.brightness,
      contrast:     vizParams.contrast,
      gamma:        vizParams.gamma,
      sigma:        vizParams.sigma,
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    vizParams.colorScheme, vizParams.brightness, vizParams.contrast,
    vizParams.gamma, vizParams.sigma,
    vizParams.colorPosReal, vizParams.colorNegReal,
    vizParams.colorPosImag, vizParams.colorNegImag,
    stateLabel,
  ]);

  async function initWorkspace(canvas: HTMLCanvasElement, hasWebGPU: boolean) {
    try {
      const bundle = await createScene(canvas);
      sceneRef.current = bundle;
      const { renderer, scene, camera, controls } = bundle;

      const stars = createStarField();
      starsRef.current = stars;
      scene.add(stars.points);
      scene.add(createNucleusGlow());

      // Laser beam visual
      const laser = new LaserBeamObject();
      laserRef.current = laser;
      scene.add(laser.group);

      // Photon emission particles
      const photons = new PhotonEmitter();
      photonRef.current = photons;
      scene.add(photons.group);

      const wf = new WavefunctionObject(false);
      wfRef.current = wf;
      const schemeIndex: Record<string, number> = {
        domain: 0, custom: 1, spectral: 2, density: 3, "phase-wheel": 4,
      };
      const vp = useVizStore.getState();
      const stateOverride = STATE_VIZ_OVERRIDES[stateLabelRef.current] ?? {};
      wf.updateUniforms({
        state:               ORBITAL_STATE_INDEX[stateLabelRef.current] ?? 0,
        colorMode:           colorMode === "domain" ? 0 : 1,
        vizMode:             vizMode   === "3d-volume" ? 0 : 1,
        laserEnabled:        0,
        laserAmplitude:      0.0,
        laserOmega:          0.0,
        omegaRes:            OMEGA_RES[stateLabelRef.current] ?? transitionFrequency(1, 2),
        laserPolarization:   0,
        colorScheme:    schemeIndex[vp.colorScheme] ?? 0,
        colorPosReal: hexToVec3(vp.colorPosReal),
        colorNegReal: hexToVec3(vp.colorNegReal),
        colorPosImag: hexToVec3(vp.colorPosImag),
        colorNegImag: hexToVec3(vp.colorNegImag),
        spectralHue:  SPECTRAL_HUE[stateLabelRef.current] ?? 275,
        brightness:   stateOverride.brightness ?? vp.brightness,
        contrast:     vp.contrast,
        gamma:        stateOverride.gamma ?? vp.gamma,
        sigma:        stateOverride.sigma ?? vp.sigma,
      });
      scene.add(wf.mesh);

      let gpuActive = false;
      if (hasWebGPU) {
        const device = await acquireWebGPUDevice();
        if (device) {
          const tdse = new TDSEStep();
          await tdse.init(device);
          tdse.reset(stateLabelRef.current);
          tdseRef.current = tdse;

          const obs = new ObservablesReader(tdse, 6);
          obs.setCallback(pushObs);
          obsRef.current = obs;
          gpuActive = true;
        }
      }

      setWebgpuActive(gpuActive);
      setGpuReady(true);
      startTime.current = performance.now();
      loop(renderer, scene, camera, controls);
      revealPage();
    } catch (err) {
      console.error("[QuantumWorkspace] Init failed:", err);
      revealPage();
    }
  }

  function loop(
    renderer: THREE.WebGLRenderer,
    scene:    THREE.Scene,
    camera:   THREE.PerspectiveCamera,
    controls: SceneBundle["controls"],
  ) {
    function frame() {
      rafRef.current = requestAnimationFrame(frame);
      const now     = performance.now();
      const elapsed = (now - startTime.current) / 1000;
      const dtSec   = Math.min((now - (lastTime.current || now)) / 1000, 0.1);
      lastTime.current = now;
      starsRef.current?.update(elapsed);

      const { playing, stepsPerFrame, showLaser, showPhotons } = useSimulationStore.getState();
      const ls = useLaserStore.getState();
      const omegaRes = OMEGA_RES[stateLabelRef.current] ?? transitionFrequency(1, 2);

      if (playing) {
        for (let i = 0; i < stepsPerFrame; i++) {
          // Advance TDSE on WebGPU path
          if (tdseRef.current?.isReady()) {
            tdseRef.current.step(DT, ls.time, {
              enabled:      ls.enabled,
              omega:        ls.omega,
              amplitude:    ls.amplitude,
              polarization: ls.polarization === "circular" ? 1 : 0,
            });
          }
          // Time always advances while playing — drives GLSL animation on fallback too
          ls.tickTime(DT);
        }
        if (tdseRef.current?.isReady()) obsRef.current?.tick();
      }

      wfRef.current?.updateUniforms({
        time:              ls.time,
        laserEnabled:      ls.enabled ? 1 : 0,
        laserAmplitude:    ls.amplitude,
        laserOmega:        ls.omega,
        omegaRes,
        laserPolarization: ls.polarization === "circular" ? 1 : 0,
      });

      // ── Laser beam visual ────────────────────────────────────────────────
      if (laserRef.current) {
        laserRef.current.group.visible = showLaser;
        if (showLaser) {
          const beamParams: LaserBeamParams = {
            enabled:      ls.enabled,
            omega:        ls.omega,
            omegaRes,
            amplitude:    ls.amplitude,
            polarization: ls.polarization === "circular" ? 1 : 0,
            time:         ls.time,
            playing,
          };
          laserRef.current.update(beamParams);
        }
      }

      // ── Photon emission particles ─────────────────────────────────────────
      if (photonRef.current) {
        photonRef.current.group.visible = showPhotons;
        if (showPhotons) {
          const photonParams: PhotonEmitterParams = {
            enabled:   ls.enabled,
            omega:     ls.omega,
            omegaRes,
            amplitude: ls.amplitude,
            time:      ls.time,
            playing,
          };
          photonRef.current.update(photonParams, dtSec);
        }
      }

      controls.update();
      renderer.render(scene, camera);
    }
    frame();
  }

  // ── Computed sidebar heights ──────────────────────────────────────────────
  const sidebarStyle: React.CSSProperties = {
    position:   "absolute",
    top:        TOP_BAR_H,
    bottom:     BOTTOM_BAR_H,
    width:      SIDEBAR_W,
    overflowY:  "auto",
    overflowX:  "hidden",
    zIndex:     10,
    display:    "flex",
    flexDirection: "column",
    gap:        10,
    padding:    "10px 0",
    // Custom scrollbar
    scrollbarWidth: "thin",
    scrollbarColor: "rgba(255,255,255,0.12) transparent",
  };

  return (
    <div
      className="relative w-full h-full overflow-hidden"
      style={{ background: "#020408" }}
    >
      {/* ── 3D Canvas fills entire background ──────────────────────────────── */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full"
        style={{ display: "block" }}
      />

      {/* ═══════════════════════════════════════════════════════════════════════
          TOP BAR — state selector + sim time + GPU badge
      ════════════════════════════════════════════════════════════════════════ */}
      <div
        className="absolute top-0 left-0 right-0 z-20 flex items-center gap-3 px-4"
        style={{
          height:     TOP_BAR_H,
          background: "rgba(2,4,8,0.75)",
          backdropFilter: "blur(16px)",
          borderBottom: "1px solid rgba(255,255,255,0.07)",
        }}
      >
        {/* State tabs */}
        <StateInitSection />

        {/* Spacer */}
        <div className="flex-1" />

        {/* GPU badge */}
        {caps.checked && (
          <div className="flex-shrink-0">
            <WebGPUBadge active={webgpuActive} />
          </div>
        )}
      </div>

      {/* ═══════════════════════════════════════════════════════════════════════
          LEFT SIDEBAR — orbital info · radial chart · emission spectrum
      ════════════════════════════════════════════════════════════════════════ */}
      <div style={{ ...sidebarStyle, left: 12 }}>
        <Card>
          <QuantumStateInfo />
        </Card>
        <Card>
          <RadialProbabilityChart />
        </Card>
        <Card>
          <EmissionSpectrum />
        </Card>
        {webgpuActive && (
          <>
            <Card>
              <EnergyChart data={history.energy} />
            </Card>
            <Card>
              <DipoleChart data={history.dipoleZ} />
            </Card>
          </>
        )}
      </div>

      {/* ═══════════════════════════════════════════════════════════════════════
          RIGHT SIDEBAR — laser · sim controls · viz (mode + colors combined)
      ════════════════════════════════════════════════════════════════════════ */}
      <div style={{ ...sidebarStyle, right: 12 }}>
        <Card>
          <LaserSection />
        </Card>
        <Card>
          <SimControls />
        </Card>
        <Card>
          <VizControlPanel />
        </Card>
      </div>

      {/* ═══════════════════════════════════════════════════════════════════════
          BOTTOM BAR — sim status HUD + fallback notice
      ════════════════════════════════════════════════════════════════════════ */}
      <div
        className="absolute bottom-0 left-0 right-0 z-20 flex items-center justify-center px-4"
        style={{
          height:     BOTTOM_BAR_H,
          background: "rgba(2,4,8,0.65)",
          backdropFilter: "blur(16px)",
          borderTop:  "1px solid rgba(255,255,255,0.07)",
        }}
      >
        <SimStatusHUD history={history} />
        {caps.checked && !caps.webgpu && (
          <div className="absolute right-4">
            <FallbackBanner />
          </div>
        )}
      </div>
    </div>
  );
}
