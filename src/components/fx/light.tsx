"use client";

import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";

/**
 * A tile of mashrabiya (carved wooden screen): eight-pointed stars in a
 * lattice. Its shadow is drawn with a wide faint stroke under a narrow dark
 * one, so the edges come out soft without a blur filter (cheap to scroll).
 */
const STAR_LATTICE =
  "<rect x='19' y='19' width='26' height='26'/><rect x='19' y='19' width='26' height='26' transform='rotate(45 32 32)'/>" +
  "<path d='M32 0 V13.6 M32 50.4 V64 M0 32 H13.6 M50.4 32 H64'/>";
const tile = (soft: boolean) =>
  encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'>` +
      `<g fill='none' stroke='#2a1e14' stroke-linejoin='round'>` +
      (soft ? `<g stroke-width='5.5' stroke-opacity='.22'>${STAR_LATTICE}</g><g stroke-width='2.4'>${STAR_LATTICE}</g>` : `<g stroke-width='3'><path d='M32 6 L40 24 L58 32 L40 40 L32 58 L24 40 L6 32 L24 24 Z'/><rect x='18' y='18' width='28' height='28' transform='rotate(45 32 32)'/><path d='M0 0 L12 12 M64 0 L52 12 M0 64 L12 52 M64 64 L52 52'/></g>`) +
      `</g></svg>`,
  );
const LATTICE = tile(false);
const LATTICE_SOFT = tile(true);

/**
 * Sunlight falling through a mashrabiya onto a plaster wall: a warm wash of
 * light carrying a soft star-lattice shadow, drifting very slowly. Used on
 * the landing page. Pure CSS; still when motion is reduced.
 */
export function MashrabiyaLight({ className = "", strength = 1 }: { className?: string; strength?: number }) {
  return (
    <div aria-hidden className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}>
      <div
        className="light-drift absolute -inset-[20%]"
        style={{
          opacity: strength,
          background:
            "radial-gradient(38% 30% at 62% 34%, rgba(255,240,208,.75), rgba(255,236,200,.25) 55%, transparent 75%)",
        }}
      />
      <div
        className="lattice-drift absolute -inset-[30%]"
        style={{
          opacity: 0.07 * strength,
          backgroundImage: `url("data:image/svg+xml,${LATTICE}")`,
          backgroundSize: "96px 96px",
          filter: "blur(2.5px)",
          transform: "perspective(900px) rotateX(38deg) rotateZ(-14deg)",
          maskImage: "radial-gradient(34% 28% at 62% 36%, #000 30%, transparent 75%)",
          WebkitMaskImage: "radial-gradient(34% 28% at 62% 36%, #000 30%, transparent 75%)",
        }}
      />
    </div>
  );
}

/**
 * The day passing over the invitation. A patch of sunlight, patterned by a
 * mashrabiya's shadow, lies across the page. As the guest scrolls it travels
 * from the upper right toward the left, the shadow stretches as the sun
 * lowers, and the light warms to gold and then to dusk by the last section.
 *
 * Everything moves by transform and opacity only, so scrolling stays smooth;
 * the whole layer ignores the pointer.
 */
export function Daylight() {
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const p = useTransform(scrollYProgress, (v) => (reduce ? 0.08 : v));

  // where the sun patch lies, and how the shadow falls
  const x = useTransform(p, [0, 1], ["22vw", "-26vw"]);
  const y = useTransform(p, [0, 0.5, 1], ["-14vh", "4vh", "16vh"]);
  const drift = useTransform(p, [0, 1], [0, -320]); // the shadow slides slower than the page
  const turn = useTransform(p, [0, 1], [-12, -30]);
  const lean = useTransform(p, [0, 1], [34, 52]); // longer shadows as the sun lowers

  // the colour of the hour: morning, golden hour, dusk
  const morning = useTransform(p, [0, 0.45, 0.65], [1, 0.75, 0]);
  const golden = useTransform(p, [0.3, 0.62, 0.85, 1], [0, 1, 0.7, 0.2]);
  const dusk = useTransform(p, [0.7, 1], [0, 1]);
  const shade = useTransform(p, [0, 0.7, 1], [0.055, 0.06, 0.035]);

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-30 overflow-hidden">
      <motion.div className="absolute top-1/2 left-1/2 h-[120vmax] w-[120vmax] -translate-x-1/2 -translate-y-1/2" style={{ x, y }}>
        <div className="light-drift absolute inset-0">
          <motion.div
            className="absolute inset-0"
            style={{
              opacity: morning,
              background: "radial-gradient(32% 28% at 50% 50%, rgba(255,244,218,.34), rgba(255,240,210,.1) 55%, transparent 76%)",
            }}
          />
          <motion.div
            className="absolute inset-0"
            style={{
              opacity: golden,
              background: "radial-gradient(34% 29% at 50% 50%, rgba(255,214,140,.26), rgba(246,196,120,.08) 55%, transparent 76%)",
            }}
          />
          <motion.div
            className="absolute inset-0"
            style={{
              opacity: dusk,
              background: "radial-gradient(36% 30% at 50% 50%, rgba(236,160,128,.2), rgba(186,120,140,.07) 55%, transparent 76%)",
            }}
          />
        </div>
        {/* the screen's shadow, only where the sun falls */}
        <motion.div
          className="absolute inset-0"
          style={{
            opacity: shade,
            maskImage: "radial-gradient(28% 24% at 50% 50%, #000 20%, transparent 80%)",
            WebkitMaskImage: "radial-gradient(28% 24% at 50% 50%, #000 20%, transparent 80%)",
          }}
        >
          <motion.div
            className="absolute -inset-[25%]"
            style={{
              backgroundImage: `url("data:image/svg+xml,${LATTICE_SOFT}")`,
              backgroundSize: "112px 112px",
              rotateX: lean,
              rotateZ: turn,
              y: drift,
              transformPerspective: 1000,
            }}
          />
        </motion.div>
      </motion.div>
    </div>
  );
}
