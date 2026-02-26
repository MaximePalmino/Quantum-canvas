/**
 * SceneSetup.ts — Three.js scene, WebGL renderer, camera, OrbitControls.
 *
 * The renderer is always WebGLRenderer — it supports RawShaderMaterial and
 * all standard Three.js materials.  The TDSE compute engine (TDSEStep) runs
 * on a completely separate raw GPUDevice obtained directly from navigator.gpu,
 * independent of the renderer.
 *
 * Callers must call dispose() on unmount.
 */

import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

export interface SceneBundle {
  renderer:  THREE.WebGLRenderer;
  scene:     THREE.Scene;
  camera:    THREE.PerspectiveCamera;
  controls:  OrbitControls;
  dispose:   () => void;
}

export async function createScene(canvas: HTMLCanvasElement): Promise<SceneBundle> {
  // ── WebGL renderer ─────────────────────────────────────────────────────────
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(canvas.clientWidth, canvas.clientHeight);
  renderer.setClearColor(0x020408, 1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;

  // ── Scene ──────────────────────────────────────────────────────────────────
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x020408, 0.012);

  // ── Camera ─────────────────────────────────────────────────────────────────
  const aspect = canvas.clientWidth / canvas.clientHeight;
  const camera = new THREE.PerspectiveCamera(60, aspect, 0.5, 500);
  camera.position.set(0, 0, 55);

  // ── OrbitControls ──────────────────────────────────────────────────────────
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping  = true;
  controls.dampingFactor  = 0.06;
  controls.rotateSpeed    = 0.5;
  controls.minDistance    = 20;
  controls.maxDistance    = 120;
  controls.enablePan      = false;
  controls.autoRotate     = false;

  // ── Resize handler ─────────────────────────────────────────────────────────
  function onResize() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }
  window.addEventListener("resize", onResize);

  function dispose() {
    window.removeEventListener("resize", onResize);
    controls.dispose();
    renderer.dispose();
  }

  return { renderer, scene, camera, controls, dispose };
}

/**
 * Acquire a raw WebGPU device for TDSE compute — completely independent of
 * the Three.js renderer.  Returns null if WebGPU is unavailable.
 */
export async function acquireWebGPUDevice(): Promise<GPUDevice | null> {
  try {
    if (typeof navigator === "undefined" || !("gpu" in navigator)) return null;
    const adapter = await (navigator as any).gpu.requestAdapter({ powerPreference: "high-performance" });
    if (!adapter) return null;
    const device = await adapter.requestDevice();
    return device;
  } catch {
    return null;
  }
}
