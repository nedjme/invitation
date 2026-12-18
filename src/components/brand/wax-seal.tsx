import { Emblem } from "./emblem";

/*
 * The wax seal: antique brass wax with the N × A pressed into it. The light on
 * the wax follows the CSS variables --lx / --ly (0…100) when an ancestor sets
 * them (the envelope does, from the pointer or the phone's tilt).
 */

// an irregular wax outline, fixed so it never changes between renders
export const BLOB = (() => {
  const n = 28;
  const pts = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    const r = 46 + 2.6 * Math.sin(i * 2.7) + 1.8 * Math.cos(i * 5.3) + 1.2 * Math.sin(i * 11.1);
    return [50 + r * Math.cos(a), 50 + r * Math.sin(a)];
  });
  const mid = (p: number[], q: number[]) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  let d = `M${mid(pts[n - 1], pts[0]).map((v) => v.toFixed(2)).join(" ")}`;
  for (let i = 0; i < n; i++) {
    const p = pts[i];
    const m = mid(p, pts[(i + 1) % n]);
    d += ` Q${p[0].toFixed(2)} ${p[1].toFixed(2)} ${m[0].toFixed(2)} ${m[1].toFixed(2)}`;
  }
  return `${d} Z`;
})();

export const BLOB_MASK = (() => {
  const url = `url("data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><path d='${BLOB}'/></svg>`,
  )}")`;
  return { maskImage: url, WebkitMaskImage: url, maskSize: "100% 100%", WebkitMaskSize: "100% 100%" } as const;
})();

export function SealFace({ size }: { size: number }) {
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" width={size} height={size} className="absolute inset-0 overflow-visible" aria-hidden>
        <defs>
          <radialGradient id="seal-wax" cx="38%" cy="32%" r="75%">
            <stop offset="0" stopColor="#ecd9a6" />
            <stop offset="0.35" stopColor="#c9a86b" />
            <stop offset="0.75" stopColor="#9c7a43" />
            <stop offset="1" stopColor="#6d5228" />
          </radialGradient>
          <radialGradient id="seal-well" cx="55%" cy="60%" r="70%">
            <stop offset="0" stopColor="#c4a165" />
            <stop offset="1" stopColor="#a5834b" />
          </radialGradient>
        </defs>
        <path d={BLOB} fill="url(#seal-wax)" />
        <path d={BLOB} fill="none" stroke="#5e4622" strokeOpacity={0.5} strokeWidth={0.8} />
        {/* the pressed well, with a raised rim catching the light */}
        <circle cx="50" cy="50" r="35" fill="url(#seal-well)" />
        <circle cx="50" cy="50" r="35" fill="none" stroke="#f1e2b8" strokeOpacity={0.75} strokeWidth={1.4} strokeDasharray="70 150" transform="rotate(160 50 50)" />
        <circle cx="50" cy="50" r="35.5" fill="none" stroke="#5a431f" strokeOpacity={0.55} strokeWidth={1.2} strokeDasharray="80 140" transform="rotate(-20 50 50)" />
      </svg>
      <span
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2"
        style={{ filter: "drop-shadow(0 0.8px 0 rgba(255,238,196,.65)) drop-shadow(0 -0.7px 0 rgba(50,32,8,.55))" }}
      >
        <Emblem size={Math.round(size * 0.6)} variant="mono" color="#7d6033" title="" />
      </span>
      {/* the light moving over the wax as the envelope tilts */}
      <span
        aria-hidden
        className="absolute inset-0"
        style={{
          ...BLOB_MASK,
          background:
            "radial-gradient(45% 45% at calc(var(--lx, 38) * 1%) calc(var(--ly, 30) * 1%), rgba(255,247,222,.62), rgba(255,240,205,.16) 55%, transparent 75%)",
        }}
      />
    </div>
  );
}

