"use client";

import { useId } from "react";

/*
 * The architectural vocabulary of the invitation — used sparingly:
 *   Star8       khatam, the eight-pointed star (two interlaced squares)
 *   Zellige     star-and-cross tessellation, tone-on-tone like an emboss
 *   Lattice     a short mashrabiya-like band used between sections
 */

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
