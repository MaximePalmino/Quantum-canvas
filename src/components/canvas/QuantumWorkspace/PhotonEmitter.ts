/**
 * PhotonEmitter.ts
 *
 * Spontaneous emission particle system.
 *
 * When the atom is driven near resonance (Lorentzian fraction > threshold),
 * the excited state can spontaneously decay, emitting a photon as a glowing
 * sprite that flies outward from the nucleus and fades.
 *
 * Physics:
 *   - Emission rate ∝ excited-state population (Lorentzian × Rabi oscillation)
 *   - Photon color encodes the emitted photon energy: ω_res → visible wavelength
 *     mapped via the standard nm→RGB conversion.
 *   - Each photon is a `THREE.Sprite` with additive blending that travels
 *     radially outward at ~c (in scene units) and fades over ~0.4s wall-clock.
 *
 * Pool:
 *   A fixed pool of N_POOL sprites is pre-created and recycled to avoid
 *   per-frame allocation.  Inactive photons are hidden (opacity 0, off-screen).
 *
 * Usage:
 *   const emitter = new PhotonEmitter()
 *   scene.add(emitter.group)
 *   // per frame:
 *   emitter.update(params, deltaSeconds)
 */

import * as THREE from "three";

const N_POOL       = 40;   // max simultaneous photons
const PHOTON_SPEED = 30;   // units per second (Bohr/s, visual)
const PHOTON_LIFE  = 0.9;  // seconds before fully faded
const EMIT_RATE    = 3.5;  // average photons per second at full resonance

// ── Wavelength (nm) → approximate sRGB ───────────────────────────────────────
// Covers the range 360–780 nm using piecewise linear approximations.
function wavelengthToRGB(nm: number): THREE.Color {
  let r = 0, g = 0, b = 0;
  if      (nm >= 380 && nm < 440) { r = -(nm - 440) / 60; b = 1; }
  else if (nm >= 440 && nm < 490) { g = (nm - 440) / 50;  b = 1; }
  else if (nm >= 490 && nm < 510) { g = 1; b = -(nm - 510) / 20; }
  else if (nm >= 510 && nm < 580) { r = (nm - 510) / 70;  g = 1; }
  else if (nm >= 580 && nm < 645) { r = 1; g = -(nm - 645) / 65; }
  else if (nm >= 645 && nm <= 780){ r = 1; }
  // UV / deep UV: violet-ish
  else if (nm < 380)              { r = 0.4; g = 0; b = 0.9; }
  // IR: red
  else                            { r = 1; g = 0.2; b = 0; }
  // Gamma correction for perceptual brightness
  const gamma = 0.8;
  return new THREE.Color(
    Math.pow(Math.max(r, 0), gamma),
    Math.pow(Math.max(g, 0), gamma),
    Math.pow(Math.max(b, 0), gamma),
  );
}

/**
 * Convert atomic-unit frequency (a.u.) → approximate wavelength in nm.
 * 1 a.u. of energy ≈ 27.211 eV; E = hc/λ → λ(nm) = 1239.8 / E(eV)
 */
function omegaToNm(omega: number): number {
  const eV = omega * 27.211;
  return 1239.8 / eV;
}

// ── Sprite texture (soft round glow) ─────────────────────────────────────────
function makePhotonTexture(): THREE.CanvasTexture {
  const size = 64;
  const c = document.createElement("canvas");
  c.width  = size;
  c.height = size;
  const ctx = c.getContext("2d")!;
  const mid = size / 2;
  const grad = ctx.createRadialGradient(mid, mid, 0, mid, mid, mid);
  grad.addColorStop(0,    "rgba(255,255,255,1)");
  grad.addColorStop(0.25, "rgba(255,255,255,0.85)");
  grad.addColorStop(0.6,  "rgba(255,255,255,0.3)");
  grad.addColorStop(1,    "rgba(0,0,0,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(c);
}

// ── Particle state ────────────────────────────────────────────────────────────
interface Particle {
  sprite:  THREE.Sprite;
  vel:     THREE.Vector3;  // direction × speed (units/s)
  age:     number;         // seconds since spawn
  active:  boolean;
}

export interface PhotonEmitterParams {
  enabled:  boolean;
  omega:    number;   // laser frequency (a.u.)
  omegaRes: number;   // resonant frequency (a.u.)
  amplitude: number;  // E₀ (a.u.)
  time:     number;   // sim time (a.u.)
  playing:  boolean;
}

export class PhotonEmitter {
  readonly group: THREE.Group;

  private pool:       Particle[]           = [];
  private tex:        THREE.CanvasTexture;
  private _accumulator = 0;   // fractional photon count accumulator

  constructor() {
    this.group = new THREE.Group();
    this.tex   = makePhotonTexture();

    for (let i = 0; i < N_POOL; i++) {
      const mat = new THREE.SpriteMaterial({
        map:         this.tex,
        blending:    THREE.AdditiveBlending,
        depthWrite:  false,
        transparent: true,
        opacity:     0,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.scale.setScalar(3);
      sprite.renderOrder = 5;
      // Park off-screen
      sprite.position.set(0, -1000, 0);
      this.group.add(sprite);
      this.pool.push({ sprite, vel: new THREE.Vector3(), age: 0, active: false });
    }
  }

  // ── Spawn one photon ────────────────────────────────────────────────────────
  private _spawn(color: THREE.Color) {
    const p = this.pool.find(p => !p.active);
    if (!p) return;

    // Random outward direction (isotropic)
    const theta = Math.acos(2 * Math.random() - 1);
    const phi   = Math.random() * 2 * Math.PI;
    p.vel.set(
      Math.sin(theta) * Math.cos(phi),
      Math.sin(theta) * Math.sin(phi),
      Math.cos(theta),
    ).multiplyScalar(PHOTON_SPEED);

    p.sprite.position.set(0, 0, 0);
    const mat = p.sprite.material as THREE.SpriteMaterial;
    mat.color.copy(color);
    mat.opacity = 1;
    p.sprite.scale.setScalar(2.5);
    p.age    = 0;
    p.active = true;
  }

  // ── Per-frame update ────────────────────────────────────────────────────────
  update(params: PhotonEmitterParams, dtSeconds: number) {
    const visible = params.playing;
    this.group.visible = visible;

    if (!visible) {
      // Deactivate all when paused
      for (const p of this.pool) {
        if (p.active) { p.active = false; (p.sprite.material as THREE.SpriteMaterial).opacity = 0; }
      }
      this._accumulator = 0;
      return;
    }

    // Resonance fraction (same Lorentzian as GLSL shader)
    const rabi0      = params.amplitude * 60.0;
    const hw         = rabi0 * 0.5;
    const delta      = params.omega - params.omegaRes;
    const lorentzian = (hw * hw) / (delta * delta + hw * hw + 1e-12);
    // Rabi population oscillation
    const rabiPhase  = rabi0 * params.time * 0.5;
    const pExcited   = lorentzian * Math.sin(rabiPhase) ** 2;

    // Emission only when laser is on AND there's real excited-state population
    const canEmit = params.enabled && pExcited > 0.15;

    // Advance existing particles
    for (const p of this.pool) {
      if (!p.active) continue;
      p.age += dtSeconds;
      const life = p.age / PHOTON_LIFE;
      if (life >= 1) {
        p.active = false;
        const mat = p.sprite.material as THREE.SpriteMaterial;
        mat.opacity = 0;
        p.sprite.position.set(0, -1000, 0);
        continue;
      }
      p.sprite.position.addScaledVector(p.vel, dtSeconds);
      const mat = p.sprite.material as THREE.SpriteMaterial;
      // Fade out smoothly in the last 60% of lifetime
      mat.opacity = Math.max(0, 1 - Math.pow(life, 2));
      // Shrink slightly as it fades
      p.sprite.scale.setScalar(2.5 * (1 - life * 0.4));
    }

    if (!canEmit) {
      this._accumulator = 0;
      return;
    }

    // Stochastic emission: rate proportional to excited population
    const rate = EMIT_RATE * pExcited;
    this._accumulator += rate * dtSeconds;
    const photonColor = wavelengthToRGB(omegaToNm(params.omegaRes));
    while (this._accumulator >= 1) {
      this._spawn(photonColor);
      this._accumulator -= 1;
    }
  }

  dispose() {
    for (const p of this.pool) {
      (p.sprite.material as THREE.Material).dispose();
    }
    this.tex.dispose();
  }
}
