/**
 * NucleusGlow.ts — Small glowing sphere at the origin representing the proton.
 *
 * Uses an additive sprite with a radial gradient texture so it blends softly
 * against the volume regardless of renderer (WebGPU or WebGL).
 */

import * as THREE from "three";

function makeGlowTexture(size = 128): THREE.Texture {
  const canvas = document.createElement("canvas");
  canvas.width  = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;

  const cx = size / 2;
  const g = ctx.createRadialGradient(cx, cx, 0, cx, cx, cx);
  g.addColorStop(0.00, "rgba(255, 240, 180, 1.0)");
  g.addColorStop(0.15, "rgba(255, 200, 80,  0.8)");
  g.addColorStop(0.50, "rgba(30,  144, 255, 0.3)");
  g.addColorStop(1.00, "rgba(0,   0,   0,   0.0)");

  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export function createNucleusGlow(): THREE.Sprite {
  const mat = new THREE.SpriteMaterial({
    map:         makeGlowTexture(),
    blending:    THREE.AdditiveBlending,
    depthWrite:  false,
    transparent: true,
    opacity:     0.9,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.setScalar(6);
  sprite.position.set(0, 0, 0);
  sprite.renderOrder = 1;
  return sprite;
}
