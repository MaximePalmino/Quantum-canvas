"use client";

import { useEffect, useRef } from "react";
import { useTransitionStore } from "@/stores/transitionStore";
import gsap from "gsap";

/**
 * Full-viewport black overlay that animates in/out during page transitions.
 * Lives in layout.tsx so it persists across route changes.
 */
export function TransitionOverlay() {
  const overlayRef = useRef<HTMLDivElement>(null);
  const overlayVisible = useTransitionStore((s) => s.overlayVisible);

  useEffect(() => {
    const el = overlayRef.current;
    if (!el) return;

    if (overlayVisible) {
      // Fade in to black — called before router.push
      gsap.to(el, {
        opacity: 1,
        duration: 0.3,
        ease: "power2.in",
        pointerEvents: "all",
      });
    } else {
      // Fade out — called after new page mounts
      gsap.to(el, {
        opacity: 0,
        duration: 0.5,
        ease: "power2.out",
        delay: 0.1,
        pointerEvents: "none",
        onComplete: () => {
          el.style.pointerEvents = "none";
        },
      });
    }
  }, [overlayVisible]);

  return (
    <div
      ref={overlayRef}
      id="transition-overlay"
      aria-hidden="true"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9999,
        background: "#020408",
        opacity: 0,
        pointerEvents: "none",
      }}
    />
  );
}
