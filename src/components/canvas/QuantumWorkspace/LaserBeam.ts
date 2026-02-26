/**
 * LaserBeam.ts
 *
 * Visible laser beam aimed at the hydrogen nucleus.
 *
 * Layout:
 *   - Linear polarization:  single beam along -X → origin
 *   - Circular polarization: two beams, -X and -Y, 90° phase-shifted
 *
 * Each beam consists of:
 *   1. A thin core `THREE.Line` with AdditiveBlending
 *   2. A row of `THREE.Sprite` glow discs spaced along the beam ("photon dots")
 *      that animate at the laser frequency to give a propagating-wave feel
 *   3. An impact sprite at the nucleus that brightens at resonance
 *
 * The `update(params)` method is called every frame from the animation loop.
 * All objects are children of `this.group` — add `group` to the scene.
 */

import * as THREE from "three";

// Beam origin distance from nucleus (Bohr)
const BEAM_START = 60;
// Number of glow sprites per beam
const N_DOTS     = 16;
// Spacing between dots (Bohr)
const DOT_SPACE  = BEAM_START / N_DOTS;

export interface LaserBeamParams {
  enabled:      boolean;
  omega:        number;   // laser frequency (a.u.)
  omegaRes:     number;   // resonant frequency (a.u.)
  amplitude:    number;   // E₀ (a.u.)
  polarization: number;   // 0 = linear, 1 = circular
  time:         number;   // accumulated sim time (a.u.)
  playing:      boolean;
}

// ── Sprite texture factory ────────────────────────────────────────────────────
function makeGlowTexture(size = 64): THREE.CanvasTexture {
  const c  = document.createElement("canvas");
  c.width  = size;
  c.height = size;
  const ctx = c.getContext("2d")!;
  const mid = size / 2;
  const grad = ctx.createRadialGradient(mid, mid, 0, mid, mid, mid);
  grad.addColorStop(0,   "rgba(255,255,255,1)");
  grad.addColorStop(0.2, "rgba(200,240,255,0.8)");
  grad.addColorStop(0.6, "rgba(100,180,255,0.3)");
  grad.addColorStop(1,   "rgba(0,0,0,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(c);
}

function makeImpactTexture(size = 128): THREE.CanvasTexture {
  const c  = document.createElement("canvas");
  c.width  = size;
  c.height = size;
  const ctx = c.getContext("2d")!;
  const mid = size / 2;
  const grad = ctx.createRadialGradient(mid, mid, 0, mid, mid, mid);
  grad.addColorStop(0,   "rgba(255,255,255,1)");
  grad.addColorStop(0.1, "rgba(180,230,255,0.9)");
  grad.addColorStop(0.4, "rgba(30,144,255,0.5)");
  grad.addColorStop(0.8, "rgba(0,80,200,0.15)");
  grad.addColorStop(1,   "rgba(0,0,0,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(c);
}

// ── Beam builder ──────────────────────────────────────────────────────────────
interface Beam {
  line:   THREE.Line;
  dots:   THREE.Sprite[];
  impact: THREE.Sprite;
  dir:    THREE.Vector3;  // unit direction (from start toward origin)
  phase:  number;         // initial phase offset (0 = linear, π/2 = circular second beam)
}

export class LaserBeamObject {
  readonly group: THREE.Group;

  private beams: Beam[]          = [];
  private glowTex:   THREE.CanvasTexture;
  private impactTex: THREE.CanvasTexture;

  // Cache to avoid re-building geometry every frame
  private _lastPolarization = -1;

  constructor() {
    this.group    = new THREE.Group();
    this.glowTex  = makeGlowTexture(64);
    this.impactTex = makeImpactTexture(128);
    this._buildBeams(0); // start with linear
  }

  // ── Build / rebuild beams for given polarization ──────────────────────────
  private _buildBeams(polarization: number) {
    // Dispose old beams
    for (const b of this.beams) {
      this.group.remove(b.line);
      b.line.geometry.dispose();
      (b.line.material as THREE.LineBasicMaterial).dispose();
      for (const s of b.dots) this.group.remove(s);
      this.group.remove(b.impact);
    }
    this.beams = [];

    const configs: Array<{ dir: THREE.Vector3; phase: number }> = [
      // Primary beam: comes from -X
      { dir: new THREE.Vector3(1, 0, 0), phase: 0 },
    ];
    if (polarization === 1) {
      // Circular: second beam 90° ahead from -Y
      configs.push({ dir: new THREE.Vector3(0, 1, 0), phase: Math.PI / 2 });
    }

    for (const { dir, phase } of configs) {
      const start = dir.clone().multiplyScalar(-BEAM_START);

      // ── Core line ──────────────────────────────────────────────────────────
      const points = [start.clone(), new THREE.Vector3(0, 0, 0)];
      const geo = new THREE.BufferGeometry().setFromPoints(points);
      const mat = new THREE.LineBasicMaterial({
        color:   0x44aaff,
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const line = new THREE.Line(geo, mat);
      line.renderOrder = 2;
      this.group.add(line);

      // ── Propagating dot sprites ────────────────────────────────────────────
      const dots: THREE.Sprite[] = [];
      for (let i = 0; i < N_DOTS; i++) {
        const sm = new THREE.SpriteMaterial({
          map:        this.glowTex,
          blending:   THREE.AdditiveBlending,
          depthWrite: false,
          transparent: true,
          opacity:    0,
          color:      new THREE.Color(0.2, 0.7, 1.0),
        });
        const s = new THREE.Sprite(sm);
        s.scale.setScalar(2.0);
        s.renderOrder = 3;
        this.group.add(s);
        dots.push(s);
      }

      // ── Impact glow at nucleus ─────────────────────────────────────────────
      const im = new THREE.SpriteMaterial({
        map:        this.impactTex,
        blending:   THREE.AdditiveBlending,
        depthWrite: false,
        transparent: true,
        opacity:    0,
        color:      new THREE.Color(0.4, 0.8, 1.0),
      });
      const impact = new THREE.Sprite(im);
      impact.scale.setScalar(8);
      impact.renderOrder = 4;
      this.group.add(impact);

      this.beams.push({ line, dots, impact, dir, phase });
    }

    this._lastPolarization = polarization;
  }

  // ── Per-frame update ──────────────────────────────────────────────────────
  update(p: LaserBeamParams) {
    const visible = p.enabled && p.playing;
    this.group.visible = visible;
    if (!visible) return;

    // Rebuild if polarization changed
    if (p.polarization !== this._lastPolarization) {
      this._buildBeams(p.polarization);
    }

    // Resonance fraction: Lorentzian, same model as GLSL
    const rabi0     = p.amplitude * 60.0;
    const hw        = rabi0 * 0.5;
    const delta     = p.omega - p.omegaRes;
    const lorentzian = (hw * hw) / (delta * delta + hw * hw + 1e-12);
    // Base beam intensity ∝ amplitude, boosted at resonance
    const baseIntensity = Math.min(p.amplitude * 40, 1.0);
    const beamAlpha     = baseIntensity * (0.4 + 0.6 * lorentzian);
    // Impact glow strong at resonance
    const impactAlpha   = baseIntensity * lorentzian;
    // Pulsation at laser omega — use wall-clock phase offset by sim time
    const pulse = 0.5 + 0.5 * Math.sin(p.omega * p.time * 10);

    for (const beam of this.beams) {
      const lineMat = beam.line.material as THREE.LineBasicMaterial;
      lineMat.opacity = beamAlpha * (0.7 + 0.3 * pulse);

      // Propagating dots: each dot moves from start toward nucleus,
      // wrapping continuously to simulate photon travel
      for (let i = 0; i < N_DOTS; i++) {
        const sprite = beam.dots[i];
        // Phase offset per dot — evenly spread along beam
        const dotPhase = (i / N_DOTS + p.omega * p.time * 0.5 + beam.phase / (2 * Math.PI)) % 1.0;
        // Position along beam: 0 = start, 1 = nucleus
        const t = dotPhase;
        const pos = beam.dir.clone().multiplyScalar(-BEAM_START * (1 - t));
        sprite.position.copy(pos);
        // Fade in as dot approaches nucleus (t→1), fade out at t=1
        const proximity = Math.sin(t * Math.PI);
        const sm = sprite.material as THREE.SpriteMaterial;
        sm.opacity = proximity * beamAlpha * 0.7;
      }

      // Impact
      const im = beam.impact.material as THREE.SpriteMaterial;
      im.opacity = impactAlpha * (0.6 + 0.4 * pulse);
      // Scale breathes at resonance
      const impactScale = 6 + 4 * lorentzian * pulse;
      beam.impact.scale.setScalar(impactScale);
    }
  }

  dispose() {
    for (const b of this.beams) {
      b.line.geometry.dispose();
      (b.line.material as THREE.Material).dispose();
      for (const s of b.dots) (s.material as THREE.Material).dispose();
      (b.impact.material as THREE.Material).dispose();
    }
    this.glowTex.dispose();
    this.impactTex.dispose();
  }
}
