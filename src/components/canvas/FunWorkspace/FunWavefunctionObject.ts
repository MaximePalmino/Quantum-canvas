/**
 * FunWavefunctionObject.ts
 *
 * Three.js mesh that renders an audio-reactive hydrogen orbital cloud.
 * Uses funRaymarch.frag.glsl.
 */

import * as THREE from "three";
import { L, RAYMARCH_STEPS } from "@/lib/wavefunctionObjectConstants";

import vertSrc from "@/gpu/glsl/raymarch.vert.glsl";
import fragSrc from "@/gpu/glsl/funRaymarch.frag.glsl";

export interface FunUniforms {
  state:          number;
  time:           number;
  // Audio (pre-smoothed)
  audioBass:      number;
  audioMid:       number;
  audioTreble:    number;
  beatImpulse:    number;
  clickBurst?:    number;
  mouseXY:        [number, number];
  spinAngle?:     number;   // continuous Y-axis rotation, radians
  // Color — audio reactivity
  hueOffset?:     number;
  lightnessBump?: number;
  // Color — user settings
  hueMin?:        number;
  hueRange?:      number;
  satBase?:       number;
  satBoost?:      number;
  lightnessBase?: number;
  // Beat distortion
  distort?:       number;   // [0,1] radial shockwave amplitude
  // Render
  sigma?:         number;
  brightness?:    number;
  gamma?:         number;
}

export class FunWavefunctionObject {
  readonly mesh: THREE.Mesh;
  private mat:   THREE.RawShaderMaterial;

  constructor() {
    const geo = new THREE.BoxGeometry(L, L, L);

    this.mat = new THREE.RawShaderMaterial({
      vertexShader:   vertSrc,
      fragmentShader: fragSrc,
      transparent:    true,
      depthWrite:     false,
      blending:       THREE.AdditiveBlending,
      uniforms: {
        u_halfL:        { value: L / 2 },
        u_steps:        { value: RAYMARCH_STEPS },
        u_time:         { value: 0.0 },
        u_state:        { value: 3 },   // 2p±1 default
        u_audioBass:    { value: 0.0 },
        u_audioMid:     { value: 0.0 },
        u_audioTreble:  { value: 0.0 },
        u_beatImpulse:  { value: 0.0 },
        u_mouseXY:      { value: new THREE.Vector2(0, 0) },
        u_spinAngle:    { value: 0.0 },
        // Color — audio
        u_hueOffset:    { value: 0.0 },
        u_lightnessBump: { value: 0.0 },
        // Color — user settings (defaults = original look)
        u_hueMin:       { value: 0.0 },
        u_hueRange:     { value: 360.0 },
        u_satBase:      { value: 1.0 },
        u_satBoost:     { value: 1.0 },
        u_lightnessBase: { value: 0.48 },
        // Distortion
        u_distort:       { value: 0.0 },
        // Render
        u_sigma:        { value: 75.0 },
        u_brightness:   { value: 1.8 },
        u_gamma:        { value: 0.32 },
      },
    });

    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mat.side = THREE.BackSide;
    this.mesh.renderOrder = 0;
  }

  updateUniforms(u: Partial<FunUniforms>): void {
    const uni = this.mat.uniforms;
    if (u.state         !== undefined) uni.u_state.value         = u.state;
    if (u.time          !== undefined) uni.u_time.value          = u.time;
    if (u.audioBass     !== undefined) uni.u_audioBass.value     = u.audioBass;
    if (u.audioMid      !== undefined) uni.u_audioMid.value      = u.audioMid;
    if (u.audioTreble   !== undefined) uni.u_audioTreble.value   = u.audioTreble;
    if (u.beatImpulse   !== undefined) uni.u_beatImpulse.value   = u.beatImpulse;
    if (u.clickBurst    !== undefined)
      uni.u_beatImpulse.value = Math.max(uni.u_beatImpulse.value, u.clickBurst);
    if (u.mouseXY       !== undefined) uni.u_mouseXY.value.set(u.mouseXY[0], u.mouseXY[1]);
    if (u.spinAngle     !== undefined) uni.u_spinAngle.value     = u.spinAngle;
    if (u.hueOffset     !== undefined) uni.u_hueOffset.value     = u.hueOffset;
    if (u.lightnessBump !== undefined) uni.u_lightnessBump.value = u.lightnessBump;
    if (u.hueMin        !== undefined) uni.u_hueMin.value        = u.hueMin;
    if (u.hueRange      !== undefined) uni.u_hueRange.value      = u.hueRange;
    if (u.satBase       !== undefined) uni.u_satBase.value       = u.satBase;
    if (u.satBoost      !== undefined) uni.u_satBoost.value      = u.satBoost;
    if (u.lightnessBase !== undefined) uni.u_lightnessBase.value = u.lightnessBase;
    if (u.distort       !== undefined) uni.u_distort.value       = u.distort;
    if (u.sigma         !== undefined) uni.u_sigma.value         = u.sigma;
    if (u.brightness    !== undefined) uni.u_brightness.value    = u.brightness;
    if (u.gamma         !== undefined) uni.u_gamma.value         = u.gamma;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mat.dispose();
  }
}
