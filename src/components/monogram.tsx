"use client";

import { motion, useReducedMotion } from "framer-motion";
import { useId } from "react";

/** Arc path between two angles (degrees, 0 = 3 o'clock, clockwise). */
function arc(cx: number, cy: number, r: number, from: number, to: number) {
  const rad = (d: number) => (d * Math.PI) / 180;
  const x1 = cx + r * Math.cos(rad(from));
  const y1 = cy + r * Math.sin(rad(from));
  const x2 = cx + r * Math.cos(rad(to));
  const y2 = cy + r * Math.sin(rad(to));
  const large = to - from > 180 ? 1 : 0;
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

const GAP = 7;
const RING_OUTER = [arc(120, 120, 108, -90 + GAP, 90 - GAP), arc(120, 120, 108, 90 + GAP, 270 - GAP)];
const RING_INNER = [arc(120, 120, 101, -90 + GAP + 2, 90 - GAP - 2), arc(120, 120, 101, 90 + GAP + 2, 270 - GAP - 2)];

interface MonogramProps {
  size?: number | string;
  /** Draw itself on mount / when it enters the viewport. */
  animated?: boolean;
  /** Curved date along the lower ring. */
  withDate?: string;
  tone?: "ink" | "light";
  className?: string;
  delay?: number;
}

/**
 * N · S monogram: an upright Roman N interlaced with an italic S inside a
 * broken double ring, punctuated with two diamonds — in the manner of
 * engraved Parisian stationery.
 */
export function Monogram({
  size = 160,
  animated = false,
  withDate,
  tone = "ink",
  className,
  delay = 0,
}: MonogramProps) {
  const reduce = useReducedMotion();
  const id = useId().replace(/:/g, "");
  const draw = animated && !reduce;

  const ringColor = tone === "light" ? "var(--gold-light)" : "var(--gold)";
  const nColor = tone === "light" ? "var(--paper)" : "var(--accent)";
  const sColor = tone === "light" ? "var(--gold-light)" : "var(--gold-deep)";

  const stroke = (i: number) =>
    draw
      ? {
          initial: { pathLength: 0, opacity: 0 },
          whileInView: { pathLength: 1, opacity: 1 },
          viewport: { once: true },
          transition: { duration: 1.8, delay: delay + i * 0.15, ease: [0.65, 0, 0.35, 1] as const },
        }
      : {};

  const letter = (i: number) =>
    draw
      ? {
          initial: { opacity: 0, filter: "blur(6px)", y: 6 },
          whileInView: { opacity: 1, filter: "blur(0px)", y: 0 },
          viewport: { once: true },
          transition: { duration: 1.4, delay: delay + 0.7 + i * 0.25, ease: [0.22, 1, 0.36, 1] as const },
        }
      : {};

  return (
    <svg
      viewBox="0 0 240 240"
      width={size}
      height={size}
      className={className}
      role="img"
      aria-label="Monogram N & S"
    >
      <defs>
        <path id={`date-${id}`} d={arc(120, 120, 86, 150, 30).replace(" 0 1 ", " 0 0 ")} />
      </defs>

      {RING_OUTER.map((d, i) => (
        <motion.path key={`o${i}`} d={d} fill="none" stroke={ringColor} strokeWidth={1.1} {...stroke(i)} />
      ))}
      {RING_INNER.map((d, i) => (
        <motion.path key={`i${i}`} d={d} fill="none" stroke={ringColor} strokeWidth={0.5} opacity={0.8} {...stroke(i + 1)} />
      ))}

      {[12, 228].map((y, i) => (
        <motion.path
          key={y}
          d={`M120 ${y - 6} L125 ${y} L120 ${y + 6} L115 ${y} Z`}
          fill={ringColor}
          {...(draw
            ? {
                initial: { scale: 0, opacity: 0 },
                whileInView: { scale: 1, opacity: 1 },
                viewport: { once: true },
                transition: { duration: 0.8, delay: delay + 1.2 + i * 0.1 },
              }
            : {})}
          style={{ transformOrigin: `120px ${y}px` }}
        />
      ))}

      <motion.text
        x="103"
        y="141"
        textAnchor="middle"
        fontSize="104"
        fontWeight={300}
        fill={nColor}
        style={{ fontFamily: "var(--font-serif)" }}
        {...letter(0)}
      >
        N
      </motion.text>
      <motion.text
        x="140"
        y="160"
        textAnchor="middle"
        fontSize="104"
        fontStyle="italic"
        fontWeight={400}
        fill={sColor}
        style={{ fontFamily: "var(--font-serif)" }}
        {...letter(1)}
      >
        S
      </motion.text>

      {withDate && (
        <motion.text
          fontSize="9.5"
          letterSpacing="3.2"
          fill={ringColor}
          style={{ fontFamily: "var(--font-sans)" }}
          {...(draw
            ? {
                initial: { opacity: 0 },
                whileInView: { opacity: 1 },
                viewport: { once: true },
                transition: { duration: 1.2, delay: delay + 1.5 },
              }
            : {})}
        >
          <textPath href={`#date-${id}`} startOffset="50%" textAnchor="middle">
            {withDate}
          </textPath>
        </motion.text>
      )}
    </svg>
  );
}
