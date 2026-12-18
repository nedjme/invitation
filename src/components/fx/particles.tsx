"use client";

import { useEffect, useRef } from "react";

/**
 * Floating motes of golden light with depth. One canvas, one sprite, one
 * animation frame loop that only runs while the canvas is on screen and the
 * tab is visible. Nearer motes are larger, brighter and drift faster; on
 * desktop they lean gently away from the pointer.
 */
export function Particles({
  className = "",
  density = 1,
  color = [221, 196, 140],
  still = false,
}: {
  className?: string;
  /** 1 = the intro's atmosphere; lower for quieter scenes. */
  density?: number;
  color?: [number, number, number];
  /** Draw once, no motion (reduced motion). */
  still?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const colorKey = color.join(",");

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    const coarse = window.matchMedia("(pointer: coarse)").matches;
    const lowPower = (navigator.hardwareConcurrency ?? 8) <= 4 || ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) <= 4;
    const dpr = Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 1.75);

    // one soft glow, drawn once and stamped for every mote
    const sprite = document.createElement("canvas");
    sprite.width = sprite.height = 64;
    const sc = sprite.getContext("2d")!;
    const grad = sc.createRadialGradient(32, 32, 0, 32, 32, 32);
    const [r, g, b] = colorKey.split(",").map(Number);
    grad.addColorStop(0, `rgba(255,248,228,1)`);
    grad.addColorStop(0.18, `rgba(${r},${g},${b},0.9)`);
    grad.addColorStop(0.45, `rgba(${r},${g},${b},0.22)`);
    grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
    sc.fillStyle = grad;
    sc.fillRect(0, 0, 64, 64);

    type P = { x: number; y: number; z: number; vx: number; vy: number; phase: number; speed: number };
    let w = 0;
    let h = 0;
    let parts: P[] = [];

    const seed = () => {
      const base = (w * h) / (coarse ? 15000 : 11000);
      const n = Math.round(Math.min(coarse ? 42 : 110, base) * density * (lowPower ? 0.55 : 1));
      parts = Array.from({ length: n }, () => {
        const z = Math.pow(Math.random(), 1.6); // most motes are far away
        return {
          x: Math.random() * w,
          y: Math.random() * h,
          z,
          vx: (Math.random() - 0.5) * 0.06,
          vy: -(0.03 + Math.random() * 0.1) * (0.4 + z),
          phase: Math.random() * Math.PI * 2,
          speed: 0.4 + Math.random() * 0.8,
        };
      });
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      w = rect.width;
      h = rect.height;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seed();
    };

    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    const onMove = (e: PointerEvent) => {
      pointer.tx = (e.clientX / window.innerWidth - 0.5) * 2;
      pointer.ty = (e.clientY / window.innerHeight - 0.5) * 2;
    };

    let raf = 0;
    let running = false;
    let last = performance.now();

    const draw = (now: number) => {
      const dt = Math.min(50, now - last) / 16.7;
      last = now;
      pointer.x += (pointer.tx - pointer.x) * 0.03;
      pointer.y += (pointer.ty - pointer.y) * 0.03;
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = "lighter";
      for (const p of parts) {
        if (!still) {
          p.x += p.vx * dt * (0.5 + p.z);
          p.y += p.vy * dt;
          p.phase += 0.012 * p.speed * dt;
          if (p.y < -20) {
            p.y = h + 20;
            p.x = Math.random() * w;
          }
          if (p.x < -20) p.x = w + 20;
          if (p.x > w + 20) p.x = -20;
        }
        const size = 2 + p.z * 9;
        const tw = 0.55 + 0.45 * Math.sin(p.phase);
        const alpha = (0.12 + p.z * 0.55) * tw;
        const px = p.x - pointer.x * 18 * p.z;
        const py = p.y - pointer.y * 12 * p.z;
        ctx.globalAlpha = alpha;
        ctx.drawImage(sprite, px - size, py - size, size * 2, size * 2);
      }
      ctx.globalAlpha = 1;
      if (running) raf = requestAnimationFrame(draw);
    };

    const start = () => {
      if (running || still) return;
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(draw);
    };
    const stop = () => {
      running = false;
      cancelAnimationFrame(raf);
    };

    resize();
    if (still) draw(performance.now());

    const ro = new ResizeObserver(() => {
      resize();
      if (still) draw(performance.now());
    });
    ro.observe(canvas);

    let visible = true;
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !document.hidden) start();
      else stop();
    });
    io.observe(canvas);
    const onVis = () => (document.hidden || !visible ? stop() : start());
    document.addEventListener("visibilitychange", onVis);
    if (!coarse) window.addEventListener("pointermove", onMove, { passive: true });

    return () => {
      stop();
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pointermove", onMove);
    };
  }, [density, still, colorKey]);

  return <canvas ref={ref} aria-hidden className={`pointer-events-none absolute inset-0 h-full w-full ${className}`} />;
}
