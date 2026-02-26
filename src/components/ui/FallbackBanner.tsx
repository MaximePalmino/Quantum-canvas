"use client";

/**
 * FallbackBanner.tsx — Banner shown at the bottom when WebGPU is not available.
 */

import { motion } from "framer-motion";

export default function FallbackBanner() {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ delay: 0.8, duration: 0.4 }}
      className="px-3 py-1 rounded-xl text-[10px] text-center"
      style={{
        background: "rgba(255,140,0,0.08)",
        border: "1px solid rgba(255,140,0,0.25)",
        color: "rgba(255,255,255,0.55)",
        maxWidth: 340,
      }}
    >
      <span style={{ color: "#ff8c00" }}>WebGPU unavailable</span>
      {" — "}WebGL analytical mode. Enable WebGPU in Chrome 113+ for live TDSE.
    </motion.div>
  );
}
