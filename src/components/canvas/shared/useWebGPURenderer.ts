"use client";

import { useEffect, useRef, useState } from "react";

export type RendererCapabilities = {
  webgpu: boolean;
  float32Filterable: boolean;
  checked: boolean;
};

/**
 * Detects WebGPU availability and optional features.
 * Safe to call on SSR — returns unchecked until browser environment confirmed.
 */
export function useWebGPUDetect(): RendererCapabilities {
  const [caps, setCaps] = useState<RendererCapabilities>({
    webgpu: false,
    float32Filterable: false,
    checked: false,
  });

  useEffect(() => {
    async function detect() {
      if (typeof navigator === "undefined" || !("gpu" in navigator)) {
        setCaps({ webgpu: false, float32Filterable: false, checked: true });
        return;
      }
      try {
        const adapter = await (navigator as Navigator & { gpu: GPU }).gpu.requestAdapter();
        if (!adapter) {
          setCaps({ webgpu: false, float32Filterable: false, checked: true });
          return;
        }
        const float32Filterable = adapter.features.has("float32-filterable" as GPUFeatureName);
        setCaps({ webgpu: true, float32Filterable, checked: true });
      } catch {
        setCaps({ webgpu: false, float32Filterable: false, checked: true });
      }
    }
    detect();
  }, []);

  return caps;
}
