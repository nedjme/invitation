"use client";

import { motion, useReducedMotion } from "framer-motion";
import { useId } from "react";

/*
 * The architectural vocabulary of the invitation — used sparingly:
 *   Star8       khatam, the eight-pointed star (two interlaced squares)
 *   Zellige     star-and-cross tessellation, tone-on-tone like an emboss
 *   ArchFrame   Moorish horseshoe arch on two jambs, drawn in fine brass line
 *   Lattice     a short mashrabiya-like band used between sections
 *   OliveSprig  a restrained botanical line drawing
 */

const HINGE = [0.65, 0, 0.35, 1] as const;

/** 16-point outline of an eight-pointed star centred on (cx, cy). */
export function starPoints(cx: number, cy: number, R: number, rotate = 0) {
  const r = R * 0.7654; // inner vertex of two overlapping squares
  const pts: string[] = [];
  for (let k = 0; k < 16; k++) {
    const a = ((k * 22.5 + rotate) * Math.PI) / 180;
    const rad = k % 2 === 0 ? R : r;
    pts.push(`${(cx + rad * Math.cos(a)).toFixed(2)},${(cy + rad * Math.sin(a)).toFixed(2)}`);
  }
  return pts.join(" ");
}

export function Star8({
  size = 14,
  className = "",
  filled = false,
  strokeWidth = 1,
}: {
  size?: number;
  className?: string;
  filled?: boolean;
  strokeWidth?: number;
}) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden>
      {filled ? (
        <polygon points={starPoints(12, 12, 11.5, 22.5)} fill="currentColor" />
      ) : (
        <g fill="none" stroke="currentColor" strokeWidth={strokeWidth} vectorEffect="non-scaling-stroke">
          <rect x="4" y="4" width="16" height="16" />
          <rect x="4" y="4" width="16" height="16" transform="rotate(45 12 12)" />
        </g>
      )}
    </svg>
  );
}

/** Tone-on-tone star-and-cross pattern filling its (positioned) parent. */
export function Zellige({
  color = "currentColor",
  opacity = 0.12,
  size = 44,
  className = "",
}: {
  color?: string;
  opacity?: number;
  size?: number;
  className?: string;
}) {
  const id = useId().replace(/:/g, "");
  const R = size / 2;
  return (
    <svg className={`pointer-events-none absolute inset-0 h-full w-full ${className}`} aria-hidden>
      <defs>
        <pattern id={`z-${id}`} width={size} height={size} patternUnits="userSpaceOnUse">
          {[
            [0, 0],
            [size, 0],
            [0, size],
            [size, size],
          ].map(([x, y]) => (
            <polygon key={`${x}-${y}`} points={starPoints(x, y, R * 0.98)} fill="none" stroke={color} strokeWidth={0.7} />
          ))}
          <polygon points={starPoints(R, R, R * 0.28, 22.5)} fill="none" stroke={color} strokeWidth={0.6} />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#z-${id})`} opacity={opacity} />
    </svg>
  );
}

/* ── Horseshoe arch ─────────────────────────────────────────────────────── */
// viewBox 300 × 186: jambs at x = 30/270 (outer) and 38/262 (inner).
const ARCH_OUTER = "M30 186 V185 A125 125 0 1 1 270 185 V186";
const ARCH_INNER = "M38 186 V183.8 A117 117 0 1 1 262 183.8 V186";
export const ARCH_FILL = "M30 186 V185 A125 125 0 1 1 270 185 V186 Z";

/**
 * A horseshoe arch whose crown is a fixed-ratio SVG and whose jambs are CSS
 * lines, so it can grow to any height around its content without distorting.
 */
export function ArchFrame({
  crown,
  children,
  className = "",
  tone = "brass",
  fill,
  animate = true,
  delay = 0,
  base = true,
}: {
  crown?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
  tone?: "brass" | "light";
  fill?: string;
  animate?: boolean;
  delay?: number;
  base?: boolean;
}) {
  const reduce = useReducedMotion();
  const draw = animate && !reduce;
  const stroke = tone === "light" ? "var(--brass-light)" : "var(--gold)";

  const line = (i: number) =>
    draw
      ? {
          initial: { pathLength: 0, opacity: 0 },
          whileInView: { pathLength: 1, opacity: 1 },
          viewport: { once: true },
          transition: { duration: 2.2, delay: delay + i * 0.2, ease: HINGE },
        }
      : {};
  const jamb = (i: number) =>
    draw
      ? {
          initial: { scaleY: 0 },
          whileInView: { scaleY: 1 },
          viewport: { once: true },
          transition: { duration: 1.6, delay: delay + 0.9 + i * 0.1, ease: HINGE },
        }
      : {};

  // the plaster wash settles in as the linework draws
  const wash = draw
    ? {
        initial: { opacity: 0 },
        whileInView: { opacity: 1 },
        viewport: { once: true },
        transition: { duration: 2.4, delay: delay + 0.6, ease: "easeOut" as const },
      }
    : {};

  return (
    <div className={`relative ${className}`}>
      <div className="relative" style={{ aspectRatio: "300 / 186" }}>
        <svg viewBox="0 0 300 186" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden>
          {fill && <motion.path d={ARCH_FILL} style={{ fill }} {...wash} />}
          <motion.path d={ARCH_OUTER} fill="none" stroke={stroke} strokeWidth={1} vectorEffect="non-scaling-stroke" {...line(0)} />
          <motion.path d={ARCH_INNER} fill="none" stroke={stroke} strokeWidth={0.6} opacity={0.75} vectorEffect="non-scaling-stroke" {...line(1)} />
          <motion.polygon
            points={starPoints(150, 25, 5.5, 22.5)}
            fill={stroke}
            {...(draw
              ? {
                  initial: { scale: 0, opacity: 0 },
                  whileInView: { scale: 1, opacity: 1 },
                  viewport: { once: true },
                  transition: { duration: 0.9, delay: delay + 1.6 },
                }
              : {})}
            style={{ transformOrigin: "150px 25px" }}
          />
        </svg>
        {crown && <div className="absolute inset-0 flex flex-col items-center justify-end pb-[5%]">{crown}</div>}
      </div>
      <div className="relative">
        {fill && <motion.div className="absolute -top-px bottom-0 left-[10%] right-[10%]" style={{ background: fill }} {...wash} />}
        {[
          "left-[10%]",
          "left-[12.667%] opacity-75",
          "right-[10%]",
          "right-[12.667%] opacity-75",
        ].map((pos, i) => (
          <motion.span
            key={pos}
            className={`absolute top-0 bottom-0 w-px origin-top ${pos}`}
            style={{ background: stroke }}
            {...jamb(i)}
          />
        ))}
        {base && (
          <motion.span
            className="absolute right-[6%] bottom-0 left-[6%] h-px"
            style={{ background: stroke }}
            {...(draw
              ? {
                  initial: { scaleX: 0 },
                  whileInView: { scaleX: 1 },
                  viewport: { once: true },
                  transition: { duration: 1.4, delay: delay + 1.8, ease: HINGE },
                }
              : {})}
          />
        )}
        <div className="relative px-[15%]">{children}</div>
      </div>
    </div>
  );
}

/** Short lattice band — a quiet section divider. */
export function Lattice({ className = "", width = 220 }: { className?: string; width?: number }) {
  const cells = 9;
  const w = 220;
  const step = w / cells;
  return (
    <svg
      viewBox={`0 0 ${w} 16`}
      width={width}
      height={(16 * width) / w}
      className={`mx-auto block text-gold ${className}`}
      aria-hidden
      style={{ maskImage: "linear-gradient(90deg, transparent, #000 22%, #000 78%, transparent)" }}
    >
      <g fill="none" stroke="currentColor" strokeWidth={0.7}>
        <line x1="0" y1="8" x2={w} y2="8" opacity={0.55} />
        {Array.from({ length: cells }, (_, i) => {
          const cx = step / 2 + i * step;
          return i === Math.floor(cells / 2) ? (
            <polygon key={i} points={starPoints(cx, 8, 7, 22.5)} fill="var(--paper)" />
          ) : (
            <polygon key={i} points={`${cx - 4},8 ${cx},4 ${cx + 4},8 ${cx},12`} fill="var(--paper)" opacity={0.9} />
          );
        })}
      </g>
    </svg>
  );
}

/** A single olive sprig in fine line, drawn on scroll. */
export function OliveSprig({ className = "", tone = "brass" }: { className?: string; tone?: "brass" | "light" | "olive" }) {
  const reduce = useReducedMotion();
  const color = tone === "light" ? "var(--brass-light)" : tone === "olive" ? "var(--accent)" : "var(--gold)";
  // anchor on the stem (x, y) and the leaf's angle — alternating up / down
  // leaves lean toward the tip, alternating above and below the stem
  const leaves: [number, number, number][] = [
    [30, 45.9, -34],
    [46, 43.6, 30],
    [64, 41.6, -32],
    [82, 40.4, 28],
    [100, 39.8, -30],
    [120, 40.0, 26],
    [140, 41.0, -26],
    [156, 42.2, 22],
  ];
  const draw = (i: number) =>
    reduce
      ? {}
      : {
          initial: { pathLength: 0, opacity: 0 },
          whileInView: { pathLength: 1, opacity: 1 },
          viewport: { once: true },
          transition: { duration: 1.2, delay: 0.3 + i * 0.12, ease: HINGE },
        };
  return (
    <svg viewBox="0 0 180 70" className={className} aria-hidden fill="none" stroke={color} strokeWidth={0.9} strokeLinecap="round">
      <motion.path d="M8 50 Q 90 32, 172 44" {...draw(0)} />
      {leaves.map(([x, y, rot], i) => (
        <motion.path
          key={i}
          d={`M${x} ${y} c 6 -4.6, 15 -4.6, 21 0 c -6 4.6, -15 4.6, -21 0 Z`}
          transform={`rotate(${rot} ${x} ${y})`}
          {...draw(i + 1)}
        />
      ))}
      <motion.path d="M74 41 q 1 4, 2 7" {...draw(9)} />
      <motion.ellipse cx="76.6" cy="51.4" rx="2.6" ry="3.4" {...draw(9)} />
      <motion.path d="M110 40 q 1 4, 1.6 6.6" {...draw(10)} />
      <motion.ellipse cx="111.8" cy="49.8" rx="2.4" ry="3.1" {...draw(10)} />
    </svg>
  );
}
