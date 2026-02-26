"use client";

/**
 * WebGPUBadge.tsx — Small badge in the top-right showing GPU mode.
 */

import { motion } from "framer-motion";

interface Props {
  active: boolean; // true = WebGPU, false = WebGL
}

export default function WebGPUBadge({ active }: Props) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.6, duration: 0.4 }}
      className="flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-mono"
      style={{
        background: active ? "rgba(0,255,204,0.08)" : "rgba(255,140,0,0.08)",
        border:     active ? "1px solid rgba(0,255,204,0.3)" : "1px solid rgba(255,140,0,0.3)",
        color:      active ? "#00ffcc" : "#ff8c00",
      }}
    >
      <span
        className="w-1.5 h-1.5 rounded-full"
        style={{ background: active ? "#00ffcc" : "#ff8c00", boxShadow: `0 0 6px ${active ? "#00ffcc" : "#ff8c00"}` }}
      />
      {active ? "WebGPU · TDSE" : "WebGL · Analytical"}
    </motion.div>
  );
}
