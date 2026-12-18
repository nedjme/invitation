"use client";

import type { Lang } from "@/lib/types";

export function LanguageToggle({
  lang,
  onChange,
  tone = "light",
}: {
  lang: Lang;
  onChange: (l: Lang) => void;
  tone?: "light" | "dark";
}) {
  const dark = tone === "dark";
  return (
    <div
      className={`flex items-center gap-2 rounded-full border px-3.5 py-2 font-sans text-[0.65rem] tracking-[0.25em] backdrop-blur-md transition-colors duration-700 ${
        dark
          ? "border-[#c5a66d]/35 bg-[#1f2b23]/55 text-[#efe4c8]"
          : "border-line bg-paper/75 text-ink shadow-[0_4px_18px_-10px_rgba(80,55,20,.35)]"
      }`}
      role="group"
      aria-label="Language"
    >
      {(["en", "fr"] as const).map((l, i) => (
        <span key={l} className="flex items-center gap-2">
          {i > 0 && <span className={`h-3 w-px ${dark ? "bg-[#c5a66d]/40" : "bg-line"}`} />}
          <button
            type="button"
            onClick={() => onChange(l)}
            aria-pressed={lang === l}
            className={`uppercase transition-colors ${
              lang === l ? (dark ? "text-[#ecd8a4]" : "text-accent") : dark ? "text-[#efe4c8]/55 hover:text-[#efe4c8]" : "text-taupe hover:text-ink"
            }`}
          >
            {l}
          </button>
        </span>
      ))}
    </div>
  );
}
