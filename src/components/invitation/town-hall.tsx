"use client";

import { motion, useReducedMotion } from "framer-motion";

const rect = (x: number, y: number, w: number, h: number) =>
  `M${x} ${y} H${x + w} V${y + h} H${x} Z`;

/** Fine-line engraving of a French town hall, drawn as it scrolls into view. */
const STRUCTURE = [
  "M8 190 H312", // ground
  rect(40, 92, 80, 98), // left wing
  rect(200, 92, 80, 98), // right wing
  "M36 92 L52 78 H120 M200 78 H268 L284 92", // mansard roofs
  rect(120, 72, 80, 118), // central pavilion
  "M112 72 L160 40 L208 72 Z", // pediment
  "M124 72 L160 49 L196 72", // inner pediment
  "M160 40 V16", // flagpole
  "M160 16 H176 L172 21 L176 26 H160", // pennant
  "M128 132 H192", // balcony
  "M128 136 H192",
];
const DETAILS = [
  // wing windows
  ...[50, 73, 96, 210, 233, 256].flatMap((x) => [rect(x, 104, 14, 24), rect(x, 146, 14, 26)]),
  // pavilion windows
  rect(134, 92, 14, 32),
  rect(172, 92, 14, 32),
  // door
  "M146 190 V160 A14 14 0 0 1 174 160 V190",
  "M160 147 V190",
  // steps
  "M136 190 V186 H184 V190",
  // clock
  "M160 54 m-7 0 a7 7 0 1 0 14 0 a7 7 0 1 0 -14 0",
  "M160 54 V49.5 M160 54 L163 55.5",
  // topiaries
  "M22 190 V176 M22 176 m-9 -8 a9 9 0 1 0 18 0 a9 9 0 1 0 -18 0",
  "M298 190 V176 M298 176 m-9 -8 a9 9 0 1 0 18 0 a9 9 0 1 0 -18 0",
];

export function TownHall({ className = "" }: { className?: string }) {
  const reduce = useReducedMotion();
  const draw = (i: number, base: number) =>
    reduce
      ? {}
      : {
          initial: { pathLength: 0, opacity: 0 },
          whileInView: { pathLength: 1, opacity: 1 },
          viewport: { once: true, margin: "0px 0px -15% 0px" },
          transition: {
            pathLength: { duration: 1.6, delay: base + i * 0.06, ease: [0.65, 0, 0.35, 1] as const },
            opacity: { duration: 0.3, delay: base + i * 0.06 },
          },
        };

  return (
    <svg viewBox="0 0 320 200" className={className} aria-hidden fill="none">
      {STRUCTURE.map((d, i) => (
        <motion.path key={`s${i}`} d={d} stroke="var(--gold)" strokeWidth={1} strokeLinejoin="round" {...draw(i, 0)} />
      ))}
      {DETAILS.map((d, i) => (
        <motion.path key={`d${i}`} d={d} stroke="var(--gold)" strokeWidth={0.7} opacity={0.85} {...draw(i, 0.8)} />
      ))}
    </svg>
  );
}
