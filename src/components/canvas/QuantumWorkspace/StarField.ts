/**
 * StarField.ts — Background star field for the workspace (vanilla Three.js).
 *
 * 10 000 points on a large sphere, slowly counter-rotating relative to the
 * orbital camera to give depth parallax.
 */

import * as THREE from "three";

export interface StarFieldObject {
  points: THREE.Points;
  /** Call each frame with elapsed time (seconds) */
  update: (elapsed: number) => void;
  dispose: () => void;
}

export function createStarField(count = 10_000, radius = 350): StarFieldObject {
  const positions = new Float32Array(count * 3);
  const sizes     = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    // Uniform random point on sphere surface
    const theta = Math.random() * 2 * Math.PI;
    const phi   = Math.acos(2 * Math.random() - 1);
    const r     = radius * (0.8 + 0.2 * Math.random()); // slight variation
    positions[i * 3 + 0] = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
    positions[i * 3 + 2] = r * Math.cos(phi);
    sizes[i] = 0.5 + Math.random() * 1.5;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("size",     new THREE.BufferAttribute(sizes,     1));

  const mat = new THREE.PointsMaterial({
    color:       0xffffff,
    size:        0.8,
    sizeAttenuation: true,
    transparent: true,
    opacity:     0.7,
    depthWrite:  false,
  });

  const points = new THREE.Points(geo, mat);
  points.renderOrder = -1;

  function update(elapsed: number) {
    points.rotation.y = elapsed * 0.005;
    points.rotation.x = elapsed * 0.002;
  }

  function dispose() {
    geo.dispose();
    mat.dispose();
  }

  return { points, update, dispose };
}
