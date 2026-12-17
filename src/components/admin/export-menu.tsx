"use client";

import { useEffect, useRef, useState } from "react";

const EXPORTS = [
  { kind: "all", label: "All guests" },
  { kind: "accepted", label: "Confirmed attendees" },
  { kind: "declined", label: "Declined" },
  { kind: "pending", label: "Pending replies" },
  { kind: "accommodation", label: "Accommodation" },
  { kind: "guestbook", label: "Guestbook messages" },
];

export function ExportMenu({ only }: { only?: string[] }) {
  const [open, setOpen] = useState(false);
  const [excel, setExcel] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const items = only ? EXPORTS.filter((e) => only.includes(e.kind)) : EXPORTS;
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="inline-flex items-center gap-2 rounded-full border border-[#e4dccd] bg-[#fffdf9] px-4.5 py-2.5 text-sm text-ink hover:border-gold"
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
          <path d="M12 4v11m0 0-4-4m4 4 4-4M5 19h14" />
        </svg>
        Export CSV
      </button>
      {open && (
        <div className="absolute right-0 z-30 mt-2 w-64 rounded-2xl border border-[#ebe3d4] bg-[#fffdf9] p-2 shadow-xl">
          {items.map((e) => (
            <a
              key={e.kind}
              href={`/admin/export/${e.kind}${excel ? "?sep=semicolon" : ""}`}
              className="block rounded-xl px-3 py-2 text-sm text-ink-soft hover:bg-[#f5efe4] hover:text-ink"
              onClick={() => setOpen(false)}
            >
              {e.label}
            </a>
          ))}
          <label className="mt-1 flex items-center gap-2 border-t border-[#f0e9dd] px-3 pt-2.5 pb-1 text-xs text-taupe">
            <input type="checkbox" checked={excel} onChange={(e) => setExcel(e.target.checked)} className="accent-[var(--accent)]" />
            French Excel format (;)
          </label>
        </div>
      )}
    </div>
  );
}
