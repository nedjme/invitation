"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";
import type { Dict } from "@/lib/i18n";

function parts(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return {
    days: Math.floor(s / 86400),
    hours: Math.floor((s % 86400) / 3600),
    minutes: Math.floor((s % 3600) / 60),
    seconds: s % 60,
  };
}

/**
 * Live countdown to the ceremony. `targetIso` is computed on the server from
 * the wedding's wall-clock time in Europe/Paris, so every guest — wherever they
 * are — counts down to the same instant.
 */
export function Countdown({ targetIso, t }: { targetIso: string; t: Dict }) {
  const target = new Date(targetIso).getTime();
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  if (now !== null && now >= target) {
    return <p className="font-serif text-4xl font-light text-accent italic">{t.todayIsTheDay}</p>;
  }

  const p = now === null ? null : parts(target - now);
  const units: [keyof ReturnType<typeof parts>, string][] = [
    ["days", t.days],
    ["hours", t.hours],
    ["minutes", t.minutes],
    ["seconds", t.seconds],
  ];

  return (
    <div className="grid grid-cols-4" role="timer" aria-live="off">
      {units.map(([key, label], i) => {
        const value = p ? String(p[key]).padStart(key === "days" ? 1 : 2, "0") : "··";
        return (
          <div
            key={key}
            className={`flex flex-col items-center px-2 sm:px-6 ${i > 0 ? "border-l border-line" : ""}`}
          >
            <span className="relative block h-[2.6rem] overflow-hidden font-serif text-[2.3rem] leading-none font-light tabular-nums text-ink sm:h-[3.6rem] sm:text-[3.2rem]">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span
                  key={value}
                  className="block"
                  initial={{ y: "-60%", opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: "60%", opacity: 0 }}
                  transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                >
                  {value}
                </motion.span>
              </AnimatePresence>
            </span>
            <span className="eyebrow mt-3 text-[0.55rem] tracking-[0.28em] sm:text-[0.62rem]">
              {label}
            </span>
          </div>
        );
      })}
    </div>
  );
}
