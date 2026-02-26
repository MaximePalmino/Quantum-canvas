"use client";

/**
 * useFunSettings.ts
 *
 * All user-configurable settings for the Fun view.
 * State is mirrored into settingsRef so the render loop always reads
 * the latest values without stale closures.
 *
 * Settings:
 *   sensitivity    — master audio reactivity multiplier [0.1, 3.0]
 *   beatThreshMult — how aggressively beats are detected [1.1, 3.0]
 *   autoSwitch     — whether to auto-cycle orbitals
 *   activeOrbitals — which orbitals are in rotation
 *   colorPreset    — named palette or "custom"
 *   hueMin         — start of hue window [0, 360)
 *   hueRange       — width of hue window [0, 360]
 *   satBase        — base saturation [0, 1]
 *   satBoost       — audio-reactive saturation boost [0, 1]
 *   lightnessBase  — base lightness [0, 1]
 */

import { useCallback, useRef, useState } from "react";
import type { OrbitalState } from "@/lib/analyticalWavefunctions";

// ── Color presets ─────────────────────────────────────────────────────────────

export interface ColorSettings {
  hueMin:        number;  // [0, 360)
  hueRange:      number;  // [0, 360]
  satBase:       number;  // [0, 1]
  satBoost:      number;  // [0, 1]
  lightnessBase: number;  // [0, 1]
}

export type ColorPresetName = "default" | "aurora" | "plasma" | "acid" | "mono" | "sunset" | "custom";

export const COLOR_PRESETS: Record<Exclude<ColorPresetName, "custom">, ColorSettings> = {
  default: { hueMin: 0,    hueRange: 360, satBase: 1.0, satBoost: 1.0, lightnessBase: 0.48 },
  aurora:  { hueMin: 120,  hueRange: 160, satBase: 0.9, satBoost: 0.8, lightnessBase: 0.42 },
  plasma:  { hueMin: 260,  hueRange: 120, satBase: 1.0, satBoost: 1.0, lightnessBase: 0.50 },
  acid:    { hueMin: 60,   hueRange: 120, satBase: 1.0, satBoost: 1.0, lightnessBase: 0.52 },
  mono:    { hueMin: 220,  hueRange: 0,   satBase: 0.0, satBoost: 0.0, lightnessBase: 0.55 },
  sunset:  { hueMin: 0,    hueRange: 80,  satBase: 1.0, satBoost: 0.9, lightnessBase: 0.46 },
};

// ── All orbitals available in the Fun view ────────────────────────────────────

export const ALL_FUN_ORBITALS: OrbitalState[] = [
  "1s", "2s", "2p0", "2p1", "3d0", "3d1", "3d2", "4f0", "4f1",
];

// ── Settings type ─────────────────────────────────────────────────────────────

export interface FunSettings {
  sensitivity:    number;          // [0.1, 3.0]  master audio reactivity
  beatThreshMult: number;          // [1.1, 3.0]  beat sensitivity
  autoSwitch:     boolean;         // auto-cycle through active orbitals
  activeOrbitals: OrbitalState[];  // which orbitals are enabled
  colorPreset:    ColorPresetName;
  color:          ColorSettings;
}

const DEFAULT_SETTINGS: FunSettings = {
  sensitivity:    0.5,                          // intentionally half-strength
  beatThreshMult: 2.0,
  autoSwitch:     true,
  activeOrbitals: ["2p1", "3d2", "3d1", "4f1", "3d0", "2p0"],
  colorPreset:    "default",
  color:          { ...COLOR_PRESETS.default },
};

// ── Hook ──────────────────────────────────────────────────────────────────────

export function useFunSettings() {
  const [settings, setSettingsState] = useState<FunSettings>(DEFAULT_SETTINGS);
  // Mirror into a ref so the render loop always sees fresh values
  const settingsRef = useRef<FunSettings>(DEFAULT_SETTINGS);

  const setSettings = useCallback((patch: Partial<FunSettings>) => {
    setSettingsState(prev => {
      const next = { ...prev, ...patch };
      settingsRef.current = next;
      return next;
    });
  }, []);

  const setColor = useCallback((patch: Partial<ColorSettings>) => {
    setSettingsState(prev => {
      const nextColor = { ...prev.color, ...patch };
      const next: FunSettings = { ...prev, color: nextColor, colorPreset: "custom" };
      settingsRef.current = next;
      return next;
    });
  }, []);

  const applyPreset = useCallback((preset: ColorPresetName) => {
    if (preset === "custom") return;
    const color = { ...COLOR_PRESETS[preset] };
    setSettingsState(prev => {
      const next: FunSettings = { ...prev, color, colorPreset: preset };
      settingsRef.current = next;
      return next;
    });
  }, []);

  const toggleOrbital = useCallback((orbital: OrbitalState) => {
    setSettingsState(prev => {
      const has = prev.activeOrbitals.includes(orbital);
      // Ensure at least 1 orbital is always active
      if (has && prev.activeOrbitals.length <= 1) return prev;
      const activeOrbitals = has
        ? prev.activeOrbitals.filter(o => o !== orbital)
        : [...prev.activeOrbitals, orbital];
      const next = { ...prev, activeOrbitals };
      settingsRef.current = next;
      return next;
    });
  }, []);

  return {
    settings,
    settingsRef,
    setSettings,
    setColor,
    applyPreset,
    toggleOrbital,
  };
}
