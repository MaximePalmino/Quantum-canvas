"use client";

import { useRef, useCallback } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { ELEMENTS, tilePosition } from "@/lib/periodicTableData";

const TILE_SIZE = 1.0;
const TILE_GAP  = 0.18;
const STEP      = TILE_SIZE + TILE_GAP;

// Block colours for instanceColor
const BLOCK_COLORS: Record<string, THREE.Color> = {
  s: new THREE.Color(0x1e60cc),
  p: new THREE.Color(0x00ccaa),
  d: new THREE.Color(0xcc6a00),
  f: new THREE.Color(0xcc1a1a),
};

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

// Grid layout constants
const COLS   = 18;
const ROWS   = 9;
const TOTAL_W = COLS * STEP;
const TOTAL_H = ROWS * STEP;

interface Props {
  hoveredZ: number | null;
  onHover: (z: number | null, pos?: THREE.Vector3) => void;
  onClickH: (worldPos: THREE.Vector3) => void;
}

export function PeriodicGrid({ hoveredZ, onHover, onClickH }: Props) {
  const meshRef = useRef<THREE.InstancedMesh | null>(null);

  // Build instance matrices + colors — called via ref callback once mesh mounts
  const initInstances = useCallback((mesh: THREE.InstancedMesh) => {
    ELEMENTS.forEach((el, i) => {
      const [col, row] = tilePosition(el);
      const x = col * STEP - TOTAL_W / 2 + STEP / 2;
      const yOffset = row >= 7 ? 0.8 : 0;
      const y = -(row * STEP - TOTAL_H / 2 + STEP / 2) - yOffset;

      _dummy.position.set(x, y, 0);
      _dummy.scale.setScalar(1);
      _dummy.rotation.set(0, 0, 0);
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);

      const baseColor = BLOCK_COLORS[el.block] ?? BLOCK_COLORS.s;
      _color.copy(baseColor);
      if (el.interactive) _color.set(0x4db8ff); // H gets bright blue
      mesh.setColorAt(i, _color);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, []);

  // Animate hover glow + H pulse every frame
  useFrame(({ clock }) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const t = clock.getElapsedTime();

    ELEMENTS.forEach((el, i) => {
      const baseColor = BLOCK_COLORS[el.block] ?? BLOCK_COLORS.s;
      _color.copy(baseColor);

      if (el.interactive) {
        const pulse = 0.7 + 0.3 * Math.sin(t * 2.5);
        _color.setRGB(0.3 * pulse, 0.72 * pulse, 1.0 * pulse);
      } else if (hoveredZ === el.Z) {
        _color.multiplyScalar(2.5);
      } else {
        _color.multiplyScalar(0.7);
      }
      mesh.setColorAt(i, _color);
    });
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });

  const handlePointerMove = (e: { instanceId?: number; stopPropagation: () => void }) => {
    e.stopPropagation();
    const mesh = meshRef.current;
    if (!mesh || e.instanceId === undefined) return;
    const el = ELEMENTS[e.instanceId];
    if (!el) return;
    mesh.getMatrixAt(e.instanceId, _dummy.matrix);
    const wp = new THREE.Vector3().setFromMatrixPosition(_dummy.matrix);
    onHover(el.Z, wp);
  };

  const handlePointerOut = () => onHover(null);

  const handleClick = (e: { instanceId?: number; stopPropagation: () => void }) => {
    e.stopPropagation();
    const mesh = meshRef.current;
    if (!mesh || e.instanceId === undefined) return;
    const el = ELEMENTS[e.instanceId];
    if (!el?.interactive) return;
    mesh.getMatrixAt(e.instanceId, _dummy.matrix);
    const wp = new THREE.Vector3().setFromMatrixPosition(_dummy.matrix);
    onClickH(wp);
  };

  return (
    <instancedMesh
      ref={(mesh) => {
        if (mesh && mesh !== meshRef.current) {
          meshRef.current = mesh;
          initInstances(mesh);
        }
      }}
      args={[undefined, undefined, ELEMENTS.length]}
      onPointerMove={handlePointerMove as any}
      onPointerOut={handlePointerOut}
      onClick={handleClick as any}
    >
      <boxGeometry args={[TILE_SIZE, TILE_SIZE, 0.12]} />
      <meshStandardMaterial
        vertexColors
        metalness={0.1}
        roughness={0.4}
        transparent
        opacity={0.92}
        toneMapped={false}
      />
    </instancedMesh>
  );
}
