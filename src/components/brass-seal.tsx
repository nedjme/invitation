import { useId } from "react";
import { INITIALS } from "./monogram";
import { starPoints } from "./ornaments";

/**
 * A matte antique-brass seal cut as an eight-pointed star, with the initials
 * stamped (debossed) into it. Flat light, no gloss.
 */
export function BrassSeal({ size = 92, className }: { size?: number; className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg
      viewBox="0 0 120 120"
      width={size}
      height={size}
      className={className}
      aria-hidden
      style={{ filter: "drop-shadow(0 5px 8px rgba(20, 28, 22, 0.35)) drop-shadow(0 1px 1px rgba(20,28,22,.35))" }}
    >
      <defs>
        <linearGradient id={`b-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#d2b67f" />
          <stop offset="0.55" stopColor="#c3a36a" />
          <stop offset="1" stopColor="#ad8d56" />
        </linearGradient>
        <filter id={`g-${id}`} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves="2" seed="4" result="n" />
          <feColorMatrix in="n" values="0 0 0 0 0.3  0 0 0 0 0.22  0 0 0 0 0.1  0 0 0 0.22 0" result="c" />
          <feComposite in="c" in2="SourceGraphic" operator="in" />
        </filter>
      </defs>

      <polygon points={starPoints(60, 60, 57, 22.5)} fill={`url(#b-${id})`} stroke="#93764a" strokeWidth={0.8} />
      <polygon points={starPoints(60, 60, 57, 22.5)} fill="#000" filter={`url(#g-${id})`} />
      {/* bevel: a thin lighter star just inside the edge */}
      <polygon points={starPoints(60, 60, 52, 22.5)} fill="none" stroke="#e2cd9d" strokeWidth={0.6} opacity={0.7} />
      <circle cx="60" cy="60" r="34" fill="none" stroke="#8d7044" strokeWidth={0.8} />
      <circle cx="60" cy="60" r="31" fill="none" stroke="#8d7044" strokeWidth={0.4} opacity={0.8} />

      {/* debossed initials: a light lip below, the cut itself in shadow */}
      <g style={{ fontFamily: "var(--font-serif)" }} textAnchor="middle" fontSize="34">
        <g fill="#e6d4a8" opacity={0.75} transform="translate(0 0.9)">
          <text x="51" y="68" fontWeight={400}>{INITIALS[0]}</text>
          <text x="69" y="74" fontStyle="italic" fontWeight={500}>{INITIALS[1]}</text>
        </g>
        <g fill="#6f5530">
          <text x="51" y="68" fontWeight={400}>{INITIALS[0]}</text>
          <text x="69" y="74" fontStyle="italic" fontWeight={500}>{INITIALS[1]}</text>
        </g>
      </g>
    </svg>
  );
}
