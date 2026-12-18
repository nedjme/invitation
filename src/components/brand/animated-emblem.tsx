"use client";

import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "framer-motion";
import { useId, useMemo, useRef } from "react";
import {
  CROWN,
  CURLS,
  GOLD_STOPS,
  LETTER_A,
  LETTER_N,
  ROSETTE,
  SHIFT,
  detailFor,
  emblemParts,
  starPoints,
  type EmblemDetail,
} from "@/lib/brand/emblem";

const DRAW = [0.65, 0, 0.35, 1] as const;
const SILK = [0.22, 1, 0.36, 1] as const;

/** When each phase begins, in seconds from `play`. */
export const EMBLEM_TIMING = { bands: 0, letters: 1.25, interlock: 2.25, metal: 2.6, sheen: 3.05, done: 3.6 } as const;

const N_PARTS = [...LETTER_N.heavy, ...LETTER_N.light];
const A_PARTS = [...LETTER_A.heavy, ...LETTER_A.light];

/**
 * The monogram being engraved: a fine line traces the N, then the A; the
 * engraving fills in from the foot up and the weave closes over the sketch;
 * the curls unwind, the star settles on the crown and a reflection passes.
 */
export function AnimatedEmblem({
  play,
  size = 220,
  className = "",
  speed = 1,
  sheenRepeat = false,
  detail,
}: {
  play: boolean;
  size?: number | string;
  className?: string;
  /** >1 is slower. */
  speed?: number;
  sheenRepeat?: boolean;
  /** Level of engraving; by default chosen from a numeric size, else full. */
  detail?: EmblemDetail;
}) {
  const reduce = useReducedMotion();
  const id = `ae${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const level = detail ?? (typeof size === "number" ? detailFor(size) : "full");
  const parts = useMemo(() => emblemParts({ id, ink: `url(#${id}-g)`, detail: level }), [id, level]);
  const T = (s: number) => s * speed;
  const state = play || reduce ? "in" : "out";
  const instant = reduce ? { duration: 0 } : undefined;

  const trace = (i: number, start: number) => ({
    variants: { out: { pathLength: 0, opacity: 0 }, in: { pathLength: 1, opacity: [0, 1, 1, 0] } },
    transition: instant
      ? { duration: 0 }
      : {
          pathLength: { duration: T(1.2), delay: T(start + i * 0.07), ease: DRAW },
          opacity: { duration: T(EMBLEM_TIMING.interlock - start - i * 0.07 + 0.3), delay: T(start + i * 0.07), times: [0, 0.08, 0.75, 1] },
        },
  });

  return (
    <motion.svg
      viewBox="-6 -6 252 252"
      width={size}
      height={size}
      className={className}
      role="img"
      aria-label="N × A"
      initial="out"
      animate={state}
    >
      <defs>
        <linearGradient id={`${id}-g`} gradientUnits="userSpaceOnUse" x1="24" y1="20" x2="216" y2="220">
          {GOLD_STOPS.map(([o, c]) => (
            <stop key={o} offset={o} stopColor={c} />
          ))}
        </linearGradient>
        <linearGradient id={`${id}-sh`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#fffaf0" stopOpacity="0.85" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        {/* the engraving fills in from the foot up, with a soft edge */}
        <linearGradient id={`${id}-wg`} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#fff" />
          <stop offset="0.82" stopColor="#fff" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <mask id={`${id}-w`} maskUnits="userSpaceOnUse" x="-30" y="-30" width="300" height="300">
          <motion.rect
            x="-30"
            width="300"
            height="330"
            fill={`url(#${id}-wg)`}
            variants={{ out: { y: 250 }, in: { y: -60 } }}
            transition={instant ?? { duration: T(1.5), delay: T(EMBLEM_TIMING.letters), ease: [0.45, 0, 0.2, 1] }}
          />
        </mask>
        <clipPath id={`${id}-all`}>
          <path d={[...N_PARTS, ...A_PARTS].join(" ")} />
        </clipPath>
      </defs>
      <defs dangerouslySetInnerHTML={{ __html: parts.defs }} />

      <g transform={`translate(0 ${SHIFT})`}>
        {/* the engraver's sketch */}
        {!reduce && (
          <g fill="none" stroke={`url(#${id}-g)`} strokeWidth={1} strokeLinejoin="round">
            {N_PARTS.map((d, i) => (
              <motion.path key={`n${i}`} d={d} {...trace(i, EMBLEM_TIMING.bands)} />
            ))}
            {A_PARTS.map((d, i) => (
              <motion.path key={`a${i}`} d={d} {...trace(i, EMBLEM_TIMING.bands + 0.45)} />
            ))}
          </g>
        )}

        {/* the engraving itself */}
        <g mask={`url(#${id}-w)`} dangerouslySetInnerHTML={{ __html: parts.letters }} />

        {/* curls unwind from the serifs */}
        <g fill="none" stroke={`url(#${id}-g)`} strokeWidth={level === "full" ? 1.9 : 2.4} strokeLinecap="round">
          {CURLS.map((c, i) => (
            <motion.path
              key={i}
              d={c.d}
              variants={{ out: { pathLength: 0, opacity: 0 }, in: { pathLength: 1, opacity: 1 } }}
              transition={instant ?? { duration: T(0.9), delay: T(EMBLEM_TIMING.interlock - 0.5 + (i % 2) * 0.08 + (i < 2 ? 0.25 : 0)), ease: DRAW }}
            />
          ))}
        </g>
        <g fill={`url(#${id}-g)`}>
          {CURLS.map((c, i) => (
            <motion.circle
              key={i}
              cx={c.ball[0]}
              cy={c.ball[1]}
              r={level === "full" ? 2.6 : 3}
              variants={{ out: { scale: 0, opacity: 0 }, in: { scale: 1, opacity: 1 } }}
              style={{ transformBox: "fill-box", transformOrigin: "center" }}
              transition={instant ?? { duration: T(0.4), delay: T(EMBLEM_TIMING.interlock + 0.3 + (i < 2 ? 0.25 : 0)), ease: SILK }}
            />
          ))}
        </g>

        {/* the star settles on the crown */}
        <motion.g
          variants={{ out: { scale: 0.2, rotate: -90, opacity: 0 }, in: { scale: 1, rotate: 0, opacity: 1 } }}
          style={{ transformBox: "fill-box", transformOrigin: "center" }}
          transition={instant ?? { duration: T(0.9), delay: T(EMBLEM_TIMING.interlock), ease: SILK }}
        >
          <polygon points={starPoints(CROWN.cx, CROWN.cy, CROWN.r, 22.5)} fill={`url(#${id}-g)`} />
          {level === "full" && (
            <polygon
              points={starPoints(CROWN.cx, CROWN.cy, CROWN.r * 0.5, 0)}
              fill="none"
              stroke="#fff"
              strokeOpacity={0.55}
              strokeWidth={0.7}
            />
          )}
        </motion.g>

        {/* a reflection passes across the metal */}
        {!reduce && (
          <g clipPath={`url(#${id}-all)`}>
            <motion.rect
              y="-20"
              width="70"
              height="280"
              fill={`url(#${id}-sh)`}
              variants={{ out: { x: -120, opacity: 0 }, in: { x: 300, opacity: [0, 1, 1, 0] } }}
              transition={{
                duration: T(1.3),
                delay: T(EMBLEM_TIMING.sheen),
                ease: "easeInOut",
                repeat: sheenRepeat ? Infinity : 0,
                repeatDelay: 6,
              }}
              style={{ skewX: -18 }}
            />
          </g>
        )}
      </g>
    </motion.svg>
  );
}

/** The larger geometric composition: rings of stars drawn from the centre out. */
export function Rosette({
  play,
  className = "",
  stroke = "#c5a66d",
  speed = 1,
  weight = 1,
}: {
  play: boolean;
  className?: string;
  stroke?: string;
  speed?: number;
  weight?: number;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.svg viewBox="-250 -250 500 500" className={className} aria-hidden initial="out" animate={play || reduce ? "in" : "out"}>
      <g fill="none" stroke={stroke} strokeLinejoin="round">
        {ROSETTE.map((r, i) => (
          <motion.path
            key={i}
            d={r.d}
            strokeWidth={r.width * weight}
            variants={{ out: { pathLength: 0, opacity: 0 }, in: { pathLength: 1, opacity: 1 } }}
            transition={reduce ? { duration: 0 } : { duration: 1.9 * speed, delay: (0.1 + r.ring * 0.28) * speed, ease: DRAW }}
          />
        ))}
      </g>
    </motion.svg>
  );
}

/** Gentle 3D tilt toward the pointer (desktop only, off with reduced motion). */
export function Tilt({ children, className = "", max = 9 }: { children: React.ReactNode; className?: string; max?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const rx = useSpring(useTransform(my, [-1, 1], [max, -max]), { stiffness: 120, damping: 18 });
  const ry = useSpring(useTransform(mx, [-1, 1], [-max, max]), { stiffness: 120, damping: 18 });
  const onMove = (e: React.PointerEvent) => {
    if (reduce || e.pointerType !== "mouse" || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    mx.set(((e.clientX - r.left) / r.width) * 2 - 1);
    my.set(((e.clientY - r.top) / r.height) * 2 - 1);
  };
  return (
    <div style={{ perspective: 900 }} className={className}>
      <motion.div
        ref={ref}
        onPointerMove={onMove}
        onPointerLeave={() => {
          mx.set(0);
          my.set(0);
        }}
        style={{ rotateX: rx, rotateY: ry, transformStyle: "preserve-3d" }}
      >
        {children}
      </motion.div>
    </div>
  );
}
