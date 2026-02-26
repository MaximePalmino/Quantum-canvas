"use client";

/**
 * MiniChart.tsx — Shared mini line chart using canvas + requestAnimationFrame.
 *
 * Props:
 *   data   — rolling array of numbers (up to 200 points)
 *   label  — axis label (left side)
 *   unit   — unit string (right label)
 *   color  — line color hex
 *   yMin, yMax — optional fixed range; if omitted, auto-ranges with 10% padding
 */

import { useEffect, useRef } from "react";

interface Props {
  data:   number[];
  label:  string;
  unit:   string;
  color:  string;
  yMin?:  number;
  yMax?:  number;
  width?:  number;
  height?: number;
}

export default function MiniChart({
  data, label, unit, color,
  yMin, yMax,
  width = 200, height = 60,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width  = width  * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);

    // Background
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = "rgba(2,4,8,0.5)";
    ctx.fillRect(0, 0, width, height);

    if (data.length < 2) {
      // Draw empty axes
      ctx.strokeStyle = "rgba(255,255,255,0.08)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, height / 2);
      ctx.lineTo(width, height / 2);
      ctx.stroke();
      return;
    }

    // Y range
    let lo = yMin !== undefined ? yMin : Math.min(...data);
    let hi = yMax !== undefined ? yMax : Math.max(...data);
    if (Math.abs(hi - lo) < 1e-10) { lo -= 0.1; hi += 0.1; }
    else { const pad = (hi - lo) * 0.1; lo -= pad; hi += pad; }

    const toY = (v: number) => height - ((v - lo) / (hi - lo)) * height;

    // Zero line
    const y0 = toY(0);
    if (y0 >= 0 && y0 <= height) {
      ctx.strokeStyle = "rgba(255,255,255,0.08)";
      ctx.lineWidth = 0.5;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(0, y0);
      ctx.lineTo(width, y0);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Line
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.lineJoin = "round";
    ctx.lineCap  = "round";
    ctx.shadowColor = color;
    ctx.shadowBlur  = 4;
    ctx.beginPath();
    data.forEach((v, i) => {
      const x = (i / (data.length - 1)) * width;
      const y = toY(v);
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    });
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Latest value label (top-right)
    const latest = data[data.length - 1];
    ctx.fillStyle = color;
    ctx.font = `${9 * dpr / dpr}px monospace`;
    ctx.textAlign = "right";
    ctx.fillText(`${latest.toFixed(4)} ${unit}`, width - 4, 12);

    // Axis label (top-left)
    ctx.fillStyle = "rgba(255,255,255,0.35)";
    ctx.textAlign = "left";
    ctx.fillText(label, 4, 12);

  }, [data, color, label, unit, width, height, yMin, yMax]);

  return (
    <canvas
      ref={canvasRef}
      style={{
        width:  `${width}px`,
        height: `${height}px`,
        borderRadius: "8px",
        border: "1px solid rgba(255,255,255,0.06)",
        display: "block",
      }}
    />
  );
}
