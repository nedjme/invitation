"use client";

import { motion, useReducedMotion } from "framer-motion";
import { starPoints } from "./ornaments";

/** The couple's initials, in one place: Nedjm Eddine · Ayoub. */
export const INITIALS = ["N", "A"] as const;

// Horseshoe arch in a 240 × 240 box: circle centred (120, 104), the arc runs
// past the half-circle and springs at 30° below the horizontal.
const C = { x: 120, y: 104 };
function horseshoe(r: number, foot: number) {
  const dx = r * Math.cos(Math.PI / 6);
  const dy = r * Math.sin(Math.PI / 6);
  const l = (C.x - dx).toFixed(2);
  const rr = (C.x + dx).toFixed(2);
  const y = (C.y + dy).toFixed(2);
  return `M${l} ${foot} V${y} A${r} ${r} 0 1 1 ${rr} ${y} V${foot}`;
}
const OUTER = horseshoe(84, 208);
const INNER = horseshoe(77, 208);

interface MonogramProps {
  size?: number | string;
  /** Draw itself when it enters the viewport. */
  animated?: boolean;
  /** Small date set beneath the threshold of the arch. */
  withDate?: string;
  tone?: "ink" | "light";
  className?: string;
  delay?: number;
}

/**
 * N · A under a horseshoe arch with a khatam keystone: an upright Roman N
 * overlapped by an italic A, drawn in fine brass line like a carved lintel.
 */
export function Monogram({ size = 160, animated = false, withDate, tone = "ink", className, delay = 0 }: MonogramProps) {
  const reduce = useReducedMotion();
  const draw = animated && !reduce;

  const line = tone === "light" ? "var(--brass-light)" : "var(--gold)";
  const nColor = tone === "light" ? "var(--paper)" : "var(--accent)";
  const sColor = tone === "light" ? "var(--brass-light)" : "var(--gold-deep)";

  const stroke = (i: number) =>
    draw
      ? {
          initial: { pathLength: 0, opacity: 0 },
          whileInView: { pathLength: 1, opacity: 1 },
          viewport: { once: true },
          transition: { duration: 2.2, delay: delay + i * 0.2, ease: [0.65, 0, 0.35, 1] as const },
        }
      : {};
  const appear = (d: number, extra: object = {}) =>
    draw
      ? {
          initial: { opacity: 0, y: 6, ...extra },
          whileInView: { opacity: 1, y: 0, scale: 1 },
          viewport: { once: true },
          transition: { duration: 1.5, delay: delay + d, ease: [0.22, 1, 0.36, 1] as const },
        }
      : {};

  return (
    <svg
      viewBox="0 0 240 240"
      width={size}
      height={size}
      className={className}
      role="img"
      aria-label={`Monogram ${INITIALS[0]} & ${INITIALS[1]}`}
    >
      <motion.path d={OUTER} fill="none" stroke={line} strokeWidth={1.1} {...stroke(0)} />
      <motion.path d={INNER} fill="none" stroke={line} strokeWidth={0.55} opacity={0.8} {...stroke(1)} />
      <motion.line x1="34" y1="208" x2="206" y2="208" stroke={line} strokeWidth={1} {...stroke(2)} />

      <motion.polygon
        points={starPoints(120, 20, 7.5, 22.5)}
        fill={line}
        style={{ transformOrigin: "120px 20px" }}
        {...appear(1.4, { scale: 0 })}
      />

      <motion.text
        x="104"
        y="152"
        textAnchor="middle"
        fontSize="96"
        fontWeight={300}
        fill={nColor}
        style={{ fontFamily: "var(--font-serif)" }}
        {...appear(0.8)}
      >
        {INITIALS[0]}
      </motion.text>
      <motion.text
        x="139"
        y="172"
        textAnchor="middle"
        fontSize="96"
        fontStyle="italic"
        fontWeight={400}
        fill={sColor}
        style={{ fontFamily: "var(--font-serif)" }}
        {...appear(1.05)}
      >
        {INITIALS[1]}
      </motion.text>

      {withDate && (
        <motion.text
          x="120"
          y="230"
          textAnchor="middle"
          fontSize="10"
          letterSpacing="3.4"
          fill={tone === "light" ? "var(--brass-light)" : "var(--gold-deep)"}
          style={{ fontFamily: "var(--font-sans)" }}
          {...appear(1.6)}
        >
          {withDate}
        </motion.text>
      )}
    </svg>
  );
}
