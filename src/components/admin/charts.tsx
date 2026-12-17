/**
 * Small, quiet charts for the dashboard. Colours validated with the dataviz
 * palette checker on the card surface (#fbf9f4):
 *   accepted #008069 · declined #c4723c — pass lightness, chroma, contrast and
 *   the normal-vision floor; protan ΔE 7.0 sits in the floor band, so every
 *   chart keeps 2px gaps, a legend and printed values as secondary encoding.
 *   pending is a neutral "remaining" grey, not a categorical slot.
 */

export const SERIES = {
  accepted: "#008069",
  declined: "#c4723c",
  pending: "#d8d0c2",
  bar: "#4a6352",
} as const;

function Tip({ children }: { children: React.ReactNode }) {
  return (
    <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 -translate-x-1/2 rounded-md bg-ink px-2.5 py-1.5 text-xs whitespace-nowrap text-paper opacity-0 shadow-lg transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
      {children}
    </span>
  );
}

/** One segmented bar: how replies split. Legend + values always visible. */
export function ReplyBar({
  accepted,
  declined,
  pending,
}: {
  accepted: number;
  declined: number;
  pending: number;
}) {
  const total = accepted + declined + pending;
  const segs = [
    { key: "Accepted", value: accepted, color: SERIES.accepted },
    { key: "Declined", value: declined, color: SERIES.declined },
    { key: "Pending", value: pending, color: SERIES.pending },
  ];
  const pct = (v: number) => (total ? Math.round((v / total) * 100) : 0);
  return (
    <div>
      <div className="flex h-6 w-full gap-[2px]" role="img" aria-label={segs.map((s) => `${s.key} ${s.value}`).join(", ")}>
        {total === 0 ? (
          <div className="h-full w-full rounded bg-[#ece6da]" />
        ) : (
          segs
            .filter((s) => s.value > 0)
            .map((s, i, arr) => (
              <div
                key={s.key}
                tabIndex={0}
                className={`group relative h-full outline-none ${i === 0 ? "rounded-l" : ""} ${i === arr.length - 1 ? "rounded-r" : ""}`}
                style={{ width: `${(s.value / total) * 100}%`, background: s.color }}
              >
                <Tip>
                  {s.key}: {s.value} ({pct(s.value)}%)
                </Tip>
              </div>
            ))
        )}
      </div>
      <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm">
        {segs.map((s) => (
          <li key={s.key} className="flex items-center gap-2 text-ink-soft">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: s.color }} aria-hidden />
            {s.key}
            <span className="font-medium text-ink tabular-nums">{s.value}</span>
            <span className="text-taupe tabular-nums">{pct(s.value)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Horizontal bars for a single measure; value at each bar's tip. */
export function BarList({
  rows,
  unit,
}: {
  rows: { label: string; value: number; hint?: string }[];
  unit?: string;
}) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="space-y-3.5">
      {rows.map((r) => (
        <li key={r.label} className="grid grid-cols-[8.5rem_1fr] items-center gap-3 text-sm">
          <span className="truncate text-ink-soft" title={r.label}>
            {r.label}
          </span>
          <span className="flex items-center gap-2.5">
            <span
              tabIndex={0}
              className="group relative block h-3.5 rounded-r-[4px] outline-none"
              style={{
                width: `${Math.max(r.value ? 2 : 0, (r.value / max) * 85)}%`,
                background: SERIES.bar,
              }}
            >
              <Tip>
                {r.label}: {r.value}
                {unit ? ` ${unit}` : ""}
                {r.hint ? ` · ${r.hint}` : ""}
              </Tip>
            </span>
            <span className="font-medium text-ink tabular-nums">{r.value}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
