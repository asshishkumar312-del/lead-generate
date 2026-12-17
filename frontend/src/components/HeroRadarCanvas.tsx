"use client";

import { useEffect, useRef } from "react";

interface Beacon {
  xFrac: number;
  yFrac: number;
  label: string;
  phase: number;
}

const BEACONS: Beacon[] = [
  { xFrac: 0.22, yFrac: 0.34, label: "AUSTIN · 30.26°N", phase: 0.2 },
  { xFrac: 0.48, yFrac: 0.24, label: "LONDON · 51.50°N", phase: 1.4 },
  { xFrac: 0.62, yFrac: 0.44, label: "DUBAI · 25.20°N", phase: 2.3 },
  { xFrac: 0.76, yFrac: 0.52, label: "BENGALURU · 12.97°N", phase: 3.1 },
  { xFrac: 0.84, yFrac: 0.66, label: "SINGAPORE · 1.35°N", phase: 4.5 },
  { xFrac: 0.31, yFrac: 0.28, label: "NEW YORK · 40.71°N", phase: 5.2 },
];

export function HeroRadarCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let width = 0;
    let height = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    function resize() {
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    resize();
    window.addEventListener("resize", resize);

    let start = performance.now();

    function draw(now: number) {
      if (!ctx) return;
      const t = (now - start) / 1000;
      ctx.clearRect(0, 0, width, height);

      const cx = width * 0.5;
      const cy = height * 0.46;
      const maxR = Math.min(width, height) * 0.48;

      // 1. Subtle coordinate dot field
      const spacing = 34;
      for (let x = spacing / 2; x < width; x += spacing) {
        for (let y = spacing / 2; y < height; y += spacing) {
          const dist = Math.hypot(x - cx, y - cy);
          if (dist > maxR * 1.45) continue;
          const falloff = Math.max(0, 1 - dist / (maxR * 1.45));
          ctx.fillStyle = `rgba(148, 163, 184, ${0.12 * falloff})`;
          ctx.fillRect(x, y, 1.3, 1.3);
        }
      }

      // 2. Concentric radar rings
      for (let i = 1; i <= 4; i++) {
        const r = (maxR / 4) * i;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.strokeStyle =
          i === 3 ? "rgba(16, 185, 129, 0.14)" : "rgba(255, 255, 255, 0.045)";
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      // 3. Crosshair axes
      ctx.beginPath();
      ctx.moveTo(cx - maxR, cy);
      ctx.lineTo(cx + maxR, cy);
      ctx.moveTo(cx, cy - maxR);
      ctx.lineTo(cx, cy + maxR);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.04)";
      ctx.lineWidth = 1;
      ctx.stroke();

      // 4. Sweeping radar beam
      const angle = t * 0.45;
      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, maxR);
      grad.addColorStop(0, "rgba(16, 185, 129, 0.18)");
      grad.addColorStop(0.65, "rgba(16, 185, 129, 0.05)");
      grad.addColorStop(1, "rgba(16, 185, 129, 0)");

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, maxR, angle - 0.55, angle);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(angle) * maxR, cy + Math.sin(angle) * maxR);
      ctx.strokeStyle = "rgba(52, 211, 153, 0.42)";
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();

      // 5. Connection arcs between beacons
      ctx.lineWidth = 1;
      for (let i = 0; i < BEACONS.length - 1; i++) {
        const a = BEACONS[i];
        const b = BEACONS[i + 1];
        const ax = a.xFrac * width;
        const ay = a.yFrac * height;
        const bx = b.xFrac * width;
        const by = b.yFrac * height;
        const pulse = 0.06 + 0.05 * Math.sin(t * 1.6 + a.phase);
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.quadraticCurveTo((ax + bx) / 2, Math.min(ay, by) - 36, bx, by);
        ctx.strokeStyle = `rgba(56, 189, 248, ${pulse})`;
        ctx.stroke();
      }

      // 6. Pulsing geographic nodes
      for (const b of BEACONS) {
        const bx = b.xFrac * width;
        const by = b.yFrac * height;
        const pulse = (t * 0.7 + b.phase) % 1;
        const ringR = 4 + pulse * 18;
        const ringAlpha = (1 - pulse) * 0.45;

        ctx.beginPath();
        ctx.arc(bx, by, ringR, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(16, 185, 129, ${ringAlpha})`;
        ctx.lineWidth = 1.2;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(bx, by, 3, 0, Math.PI * 2);
        ctx.fillStyle = "#34D399";
        ctx.fill();

        if (width > 640) {
          ctx.font = "500 10px monospace";
          ctx.fillStyle = "rgba(161, 167, 181, 0.55)";
          ctx.fillText(b.label, bx + 8, by + 3);
        }
      }

      rafId = requestAnimationFrame(draw);
    }

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full opacity-90"
    />
  );
}
