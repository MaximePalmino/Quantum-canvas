"use client";

import { useRef } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import gsap from "gsap";
import { usePageTransition } from "@/hooks/usePageTransition";

interface Props {
  hTileWorldPos: THREE.Vector3;
  onComplete?: () => void;
}

/**
 * GSAP-driven camera dive animation triggered when user clicks H.
 * Zooms camera into the H tile, triggers a particle burst, then navigates.
 */
export function useDiveTransition() {
  const { camera } = useThree();
  const { navigateTo } = usePageTransition();
  const isAnimating = useRef(false);

  const dive = (hWorldPos: THREE.Vector3) => {
    if (isAnimating.current) return;
    isAnimating.current = true;

    const tl = gsap.timeline();

    // Phase 1: Quick pull-back + tilt for dramatic effect
    tl.to(camera.position, {
      z: camera.position.z + 2,
      duration: 0.15,
      ease: "power1.out",
    });

    // Phase 2: Accelerate toward H tile
    tl.to(camera.position, {
      x: hWorldPos.x,
      y: hWorldPos.y,
      z: hWorldPos.z + 0.5,
      duration: 0.55,
      ease: "power4.in",
    });

    // Phase 3: Trigger navigation while zoom continues
    tl.call(() => {
      navigateTo("/atom/hydrogen");
    });
  };

  return { dive };
}

/**
 * Particle burst mesh at the H tile location
 */
export function HClickParticles({
  active,
  origin,
}: {
  active: boolean;
  origin: THREE.Vector3;
}) {
  const particlesRef = useRef<THREE.Points>(null!);
  const velocities = useRef<Float32Array>(new Float32Array(0));
  const initialized = useRef(false);

  const COUNT = 200;

  if (!initialized.current) {
    const v = new Float32Array(COUNT * 3);
    for (let i = 0; i < COUNT; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const speed = 0.02 + Math.random() * 0.08;
      v[i * 3]     = Math.sin(phi) * Math.cos(theta) * speed;
      v[i * 3 + 1] = Math.sin(phi) * Math.sin(theta) * speed;
      v[i * 3 + 2] = Math.cos(phi) * speed;
    }
    velocities.current = v;
    initialized.current = true;
  }

  if (!active) return null;

  return (
    <points ref={particlesRef} position={origin}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          args={[new Float32Array(COUNT * 3), 3]}
        />
      </bufferGeometry>
      <pointsMaterial
        size={0.08}
        color="#4db8ff"
        transparent
        opacity={0.9}
        sizeAttenuation
      />
    </points>
  );
}
