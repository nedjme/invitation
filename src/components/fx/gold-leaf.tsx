"use client";

import { useEffect, useRef } from "react";

/**
 * Flakes of gold leaf thrown up from a point and fluttering down over the
 * whole screen. Each flake is a torn little quad that turns over as it falls
 * (squashed along one axis by the cosine of its flip), so it flashes bright
 * when it faces the light and goes dark gold edge-on. One canvas, one frame
 * loop; it stops and calls `onEnd` once the last flake has left the screen.
 */
export function GoldLeaf({
  origin = { x: 0.5, y: 0.5 },
  onEnd,
}: {
  /** Where the burst starts, as fractions of the viewport. */
  origin?: { x: number; y: number };
  onEnd?: () => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const endRef = useRef(onEnd);
  endRef.current = onEnd;

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    const dpr = Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 2);
    let w = 0;
    let h = 0;
    const size = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    size();
    window.addEventListener("resize", size);

    const ox = origin.x * w;
    const oy = origin.y * h;
    const n = coarse ? 70 : 120;
    type F = {
      x: number;
      y: number;
      vx: number;
      vy: number;
      rot: number;
      vr: number;
      flip: number;
      vf: number;
      s: number;
      sway: number;
      ph: number;
      shape: [number, number][];
      delay: number;
      fall: number;
    };
    const flakes: F[] = Array.from({ length: n }, (_, i) => {
      // most burst up and out of the seal; some drift down from above
      const fromAbove = i % 4 === 3;
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
      const sp = 380 + Math.random() * 620;
      // mostly small flakes, a few larger leaves
      const s = 2.5 + Math.pow(Math.random(), 2.2) * 9;
      return {
        x: fromAbove ? Math.random() * w : ox + (Math.random() - 0.5) * 30,
        y: fromAbove ? -20 - Math.random() * h * 0.5 : oy,
        vx: fromAbove ? (Math.random() - 0.5) * 30 : Math.cos(a) * sp,
        vy: fromAbove ? 20 + Math.random() * 30 : Math.sin(a) * sp,
        rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 3,
        flip: Math.random() * Math.PI * 2,
        vf: 3 + Math.random() * 6,
        s,
        sway: 20 + Math.random() * 45,
        ph: Math.random() * Math.PI * 2,
        // torn leaf: an irregular, slightly elongated polygon
        shape: ((m) =>
          Array.from({ length: m }, (_, k) => {
            const a = (k / m) * Math.PI * 2 + (Math.random() - 0.5) * 0.6;
            const r = 0.55 + Math.random() * 0.6;
            return [Math.cos(a) * r * 1.25, Math.sin(a) * r * 0.8] as [
              number,
              number,
            ];
          }))(6 + Math.floor(Math.random() * 3)),
        delay: fromAbove ? 0.3 + Math.random() * 1.6 : Math.random() * 0.12,
        fall: 55 + Math.random() * 60,
      };
    });

    let raf = 0;
    let last = performance.now();
    const t0 = last;
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const time = (now - t0) / 1000;
      ctx.clearRect(0, 0, w, h);
      let alive = 0;
      for (const f of flakes) {
        if (time < f.delay) {
          alive++;
          continue;
        }
        // gravity, air, and a lazy side-to-side flutter once it slows down
        f.vy += 520 * dt;
        f.vx *= 1 - 1.6 * dt;
        f.vy *= 1 - 1.6 * dt;
        if (f.vy > f.fall) f.vy += (f.fall - f.vy) * 4 * dt;
        f.x += (f.vx + Math.sin(time * 1.7 + f.ph) * f.sway) * dt;
        f.y += f.vy * dt;
        f.rot += f.vr * dt;
        f.flip += f.vf * dt;
        if (f.y > h + 30) continue;
        alive++;

        const face = Math.cos(f.flip);
        const lit = Math.abs(face);
        ctx.save();
        ctx.translate(f.x, f.y);
        ctx.rotate(f.rot);
        ctx.scale(1, Math.max(0.08, lit));
        // beaten gold: dark edge-on, warm yellow-gold facing the light,
        // shaded across the leaf like crumpled metal
        const k = Math.pow(lit, 2.4);
        const mix = (d: number[], l: number[]) =>
          d.map((v, j) => Math.round(v + (l[j] - v) * k));
        const [r1, g1, b1] = mix([110, 82, 36], [214, 168, 82]);
        const [r2, g2, b2] = mix([150, 116, 56], [250, 222, 146]);
        const grad = ctx.createLinearGradient(-f.s, -f.s, f.s, f.s);
        grad.addColorStop(0, `rgb(${r1},${g1},${b1})`);
        grad.addColorStop(0.55, `rgb(${r2},${g2},${b2})`);
        grad.addColorStop(1, `rgb(${r1},${g1},${b1})`);
        ctx.fillStyle = grad;
        ctx.globalAlpha = 0.96;
        ctx.beginPath();
        f.shape.forEach(([px, py], j) =>
          j ? ctx.lineTo(px * f.s, py * f.s) : ctx.moveTo(px * f.s, py * f.s),
        );
        ctx.closePath();
        ctx.fill();
        if (k > 0.78) {
          // a glint as it turns to face the light
          ctx.globalAlpha = (k - 0.78) * 2.6;
          ctx.fillStyle = "#fff4d2";
          ctx.fill();
        }
        ctx.restore();
      }
      if (alive > 0 && time < 12) raf = requestAnimationFrame(frame);
      else {
        ctx.clearRect(0, 0, w, h);
        endRef.current?.();
      }
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", size);
    };
    // the burst is fired once per mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <canvas
      ref={ref}
      aria-hidden
      className="pointer-events-none fixed inset-0 z-[56] h-full w-full"
    />
  );
}
