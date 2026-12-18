"use client";

/**
 * A tile of mashrabiya (carved wooden screen): eight-pointed stars in a
 * lattice, used as the soft shadow on the landing page.
 */
const LATTICE = encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'>` +
    `<g fill='none' stroke='#2a1e14' stroke-linejoin='round' stroke-width='3'>` +
    `<path d='M32 6 L40 24 L58 32 L40 40 L32 58 L24 40 L6 32 L24 24 Z'/><rect x='18' y='18' width='28' height='28' transform='rotate(45 32 32)'/><path d='M0 0 L12 12 M64 0 L52 12 M0 64 L12 52 M64 64 L52 52'/>` +
    `</g></svg>`,
);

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
