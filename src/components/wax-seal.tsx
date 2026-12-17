import { useId } from "react";

/** Deterministic, organic outline for the poured wax. */
const BLOB = (() => {
  const pts: string[] = [];
  const n = 96;
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2;
    const r =
      52 +
      2.6 * Math.sin(5 * t + 0.6) +
      1.6 * Math.sin(11 * t + 1.9) +
      1.1 * Math.sin(17 * t + 0.3);
    pts.push(`${(60 + r * Math.cos(t)).toFixed(2)},${(60 + r * Math.sin(t)).toFixed(2)}`);
  }
  return `M${pts.join(" L")} Z`;
})();

/** A muted-gold wax seal embossed with the couple's initials. */
export function WaxSeal({ size = 92, className }: { size?: number; className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg
      viewBox="0 0 120 120"
      width={size}
      height={size}
      className={className}
      aria-hidden
      style={{ filter: "drop-shadow(0 6px 10px rgba(70, 45, 15, 0.28)) drop-shadow(0 1px 1px rgba(70,45,15,.3))" }}
    >
      <defs>
        <radialGradient id={`wax-${id}`} cx="38%" cy="32%" r="78%">
          <stop offset="0%" stopColor="#ecd8a4" />
          <stop offset="35%" stopColor="#c9a464" />
          <stop offset="75%" stopColor="#9c7a3e" />
          <stop offset="100%" stopColor="#6f5426" />
        </radialGradient>
        <radialGradient id={`well-${id}`} cx="60%" cy="65%" r="70%">
          <stop offset="0%" stopColor="#d8bb7c" />
          <stop offset="100%" stopColor="#a8864a" />
        </radialGradient>
      </defs>

      <path d={BLOB} fill={`url(#wax-${id})`} />
      {/* pressed well */}
      <circle cx="60" cy="60" r="37" fill={`url(#well-${id})`} />
      <circle cx="60" cy="60" r="37" fill="none" stroke="#6f5426" strokeOpacity=".55" strokeWidth="1.4" />
      <circle cx="60.6" cy="60.8" r="37" fill="none" stroke="#f3e3b8" strokeOpacity=".45" strokeWidth=".8" />
      <circle cx="60" cy="60" r="31.5" fill="none" stroke="#7a5d2b" strokeOpacity=".45" strokeWidth=".6" strokeDasharray="1.2 2.2" />

      {/* embossed initials: highlight + shadow + face */}
      {[
        { dx: 0.7, dy: 0.9, fill: "#f6e8c2", o: 0.55 },
        { dx: -0.6, dy: -0.7, fill: "#5e4720", o: 0.55 },
        { dx: 0, dy: 0, fill: "#b8945a", o: 1 },
      ].map((l, i) => (
        <g key={i} transform={`translate(${l.dx} ${l.dy})`} opacity={l.o}>
          <text
            x="52"
            y="70"
            textAnchor="middle"
            fontSize="34"
            fontWeight={500}
            fill={l.fill}
            style={{ fontFamily: "var(--font-serif)" }}
          >
            N
          </text>
          <text
            x="69"
            y="76"
            textAnchor="middle"
            fontSize="34"
            fontStyle="italic"
            fontWeight={500}
            fill={l.fill}
            style={{ fontFamily: "var(--font-serif)" }}
          >
            S
          </text>
        </g>
      ))}

      {/* soft specular */}
      <ellipse cx="44" cy="34" rx="16" ry="7" fill="#fff8e6" opacity=".22" transform="rotate(-28 44 34)" />
    </svg>
  );
}
