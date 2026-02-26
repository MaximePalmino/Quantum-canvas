"use client";

import { useRouter } from "next/navigation";
import { useCallback, useRef } from "react";
import { useTransitionStore } from "@/stores/transitionStore";
import gsap from "gsap";

/**
 * Hook that orchestrates page transitions:
 * 1. Fades overlay in
 * 2. Waits for animation to complete
 * 3. Pushes the new route
 * 4. Target page calls revealPage() on mount to fade overlay out
 */
export function usePageTransition() {
  const router = useRouter();
  const { setOverlayVisible, setTransitioning } = useTransitionStore();
  const tl = useRef<gsap.core.Tween | null>(null);

  const navigateTo = useCallback(
    (href: string) => {
      if (tl.current) tl.current.kill();
      setTransitioning(true);
      setOverlayVisible(true);

      // Give GSAP one tick to start the fade-in, then push route
      // after overlay is fully opaque (0.35s total: 0.3s anim + 0.05s buffer)
      tl.current = gsap.delayedCall(0.35, () => {
        router.push(href);
      });
    },
    [router, setOverlayVisible, setTransitioning]
  );

  /** Call this inside the destination page on mount */
  const revealPage = useCallback(() => {
    setOverlayVisible(false);
    setTransitioning(false);
  }, [setOverlayVisible, setTransitioning]);

  return { navigateTo, revealPage };
}
