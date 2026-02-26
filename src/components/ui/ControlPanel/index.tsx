"use client";

/**
 * ControlPanel/index.tsx — Glassmorphic floating side panel
 *
 * Contains all simulation controls.  Animated with Framer Motion:
 * slides in from the left 300ms after mount.
 */

import { motion, AnimatePresence } from "framer-motion";
import { useState } from "react";
import StateInitSection from "./StateInitSection";
import LaserSection     from "./LaserSection";
import SimControls      from "./SimControls";
import VizModeToggle    from "./VizModeToggle";

export default function ControlPanel() {
  const [collapsed, setCollapsed] = useState(false);

  return (
    // Outer div handles vertical centering — never touched by Framer Motion
    <div className="absolute top-1/2 left-5 z-10" style={{ transform: "translateY(-50%)" }}>
    <motion.div
      initial={{ x: -320, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      transition={{ duration: 0.5, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}
      className="flex"
    >
      <div
        className="glass rounded-2xl flex flex-col"
        style={{
          width: collapsed ? 0 : 240,
          overflow: "hidden",
          transition: "width 0.3s ease",
          padding: collapsed ? 0 : "20px 16px",
        }}
      >
        <AnimatePresence>
          {!collapsed && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="flex flex-col gap-5"
            >
              {/* Header */}
              <div>
                <p className="text-xs font-semibold tracking-wide" style={{ color: "rgba(255,255,255,0.7)" }}>
                  Hydrogen — 1s
                </p>
                <p className="text-[10px] mt-0.5" style={{ color: "rgba(255,255,255,0.25)" }}>
                  Split-operator TDSE · 64³ grid
                </p>
              </div>

              <div className="w-full h-px" style={{ background: "rgba(255,255,255,0.06)" }} />

              <StateInitSection />

              <div className="w-full h-px" style={{ background: "rgba(255,255,255,0.06)" }} />

              <LaserSection />

              <div className="w-full h-px" style={{ background: "rgba(255,255,255,0.06)" }} />

              <SimControls />

              <div className="w-full h-px" style={{ background: "rgba(255,255,255,0.06)" }} />

              <VizModeToggle />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Collapse toggle tab */}
      <button
        onClick={() => setCollapsed((c) => !c)}
        className="ml-1 self-center rounded-lg px-1 py-3 text-[10px] flex items-center justify-center"
        style={{
          background: "rgba(255,255,255,0.05)",
          border: "1px solid rgba(255,255,255,0.08)",
          color: "rgba(255,255,255,0.35)",
          writingMode: "vertical-rl",
        }}
        title={collapsed ? "Expand panel" : "Collapse panel"}
      >
        {collapsed ? "▶" : "◀"}
      </button>
    </motion.div>
    </div>
  );
}
