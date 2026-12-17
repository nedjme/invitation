"use client";

import { motion, useReducedMotion } from "framer-motion";
import { useEffect, useMemo, useState } from "react";
import type { Dict } from "@/lib/i18n";
import { ArchFrame, OliveSprig } from "../ornaments";

const SILK = [0.22, 1, 0.36, 1] as const;

/**
 * A few slow-drifting specks of brass dust, like light in a riad courtyard.
 * Purely decorative, so they are drawn only in the browser (after mount) —
 * this keeps server HTML and client render identical (no hydration mismatch).
 */
export function BrassMotes({ count = 18, className = "" }: { count?: number; className?: string }) {
  const reduce = useReducedMotion();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const motes = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const r = (n: number) => {
          const x = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453;
          return Math.round((x - Math.floor(x)) * 1000) / 1000;
        };
        return {
          left: `${(r(1) * 100).toFixed(2)}%`,
          top: `${(30 + r(2) * 70).toFixed(2)}%`,
          size: Math.round((1.5 + r(3) * 2.5) * 10) / 10,
          duration: 14 + r(4) * 10,
          delay: r(5) * 6,
          drift: Math.round((r(6) - 0.5) * 40),
          rotate: Math.round(r(7) * 90),
        };
      }),
    [count],
  );
  if (reduce || !mounted) return null;
  return (
    <div className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`} aria-hidden>
      {motes.map((m, i) => (
        <motion.span
          key={i}
          className="absolute block bg-gold"
          style={{
            left: m.left,
            top: m.top,
            width: m.size,
            height: m.size,
            rotate: m.rotate,
            borderRadius: "50%",
          }}
          initial={{ opacity: 0, y: 0 }}
          animate={{ opacity: [0, 0.55, 0], y: -180, x: m.drift }}
          transition={{ duration: m.duration, delay: m.delay, repeat: Infinity, ease: "linear" }}
        />
      ))}
    </div>
  );
}

interface FinalPageProps {
  name: string;
  accepted: boolean;
  names: string;
  dateLabel: string;
  t: Dict;
  onClose: () => void;
}

/** The last page of the invitation, shown right after a reply is sent. */
export function FinalPage({ name, accepted, names, dateLabel, t, onClose }: FinalPageProps) {
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={t.thankYou}
      className="paper-grain fixed inset-0 z-50 flex overflow-y-auto bg-paper px-5 py-10"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.6 } }}
      transition={{ duration: 0.8 }}
      style={{
        backgroundImage:
          "radial-gradient(90% 60% at 50% 40%, color-mix(in srgb, var(--paper-deep) 70%, transparent), transparent 72%)",
      }}
    >
      <BrassMotes count={accepted ? 12 : 6} />

      <div className="relative m-auto w-full max-w-md text-center">
        <ArchFrame
          fill="var(--beige)"
          delay={0.1}
          crown={
            <motion.svg viewBox="0 0 80 80" className="mb-2 h-14 w-14" initial="hidden" animate="visible" aria-hidden>
              <motion.circle
                cx="40"
                cy="40"
                r="36"
                fill="none"
                stroke="var(--gold)"
                strokeWidth="1"
                variants={{ hidden: { pathLength: 0 }, visible: { pathLength: 1 } }}
                transition={{ duration: 1.4, delay: 0.6, ease: [0.65, 0, 0.35, 1] }}
              />
              {accepted ? (
                <motion.path
                  d="M26 41 L36 51 L55 30"
                  fill="none"
                  stroke="var(--accent)"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  variants={{ hidden: { pathLength: 0 }, visible: { pathLength: 1 } }}
                  transition={{ duration: 0.8, delay: 1.7, ease: SILK }}
                />
              ) : (
                <motion.path
                  d="M40 56 C 26 46, 25 34, 33 31 C 37 30, 40 33, 40 36 C 40 33, 43 30, 47 31 C 55 34, 54 46, 40 56 Z"
                  fill="none"
                  stroke="var(--accent)"
                  strokeWidth="1.3"
                  strokeLinejoin="round"
                  variants={{ hidden: { pathLength: 0 }, visible: { pathLength: 1 } }}
                  transition={{ duration: 1.2, delay: 1.6, ease: SILK }}
                />
              )}
            </motion.svg>
          }
        >
          <div className="pt-4 pb-10">
        <motion.p
          className="font-serif text-[clamp(2.2rem,9vw,3rem)] leading-[1.05] font-light text-accent italic"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1.2, delay: 1.3, ease: SILK }}
        >
          {t.thankYou}, {name}
        </motion.p>

        <motion.p
          className="mx-auto mt-6 max-w-sm font-serif text-[1.15rem] leading-relaxed font-light italic text-ink-soft sm:text-xl"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 1.2, delay: 1.8 }}
        >
          {accepted ? t.thanksAccepted : t.thanksDeclined}
        </motion.p>

        <motion.div
          className="mt-10 flex flex-col items-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 1.4, delay: 2.3 }}
        >
          <OliveSprig className="w-28" />
          <p className="mt-4 font-serif text-2xl font-light text-ink">{names}</p>
          <p className="eyebrow mt-3">{dateLabel}</p>
        </motion.div>
          </div>
        </ArchFrame>

        <motion.button
          type="button"
          onClick={onClose}
          className="mt-10 font-sans text-[0.64rem] font-medium uppercase tracking-[0.3em] text-taupe underline decoration-line underline-offset-8 transition hover:text-ink"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 3 }}
        >
          {t.backToInvitation}
        </motion.button>
      </div>
    </motion.div>
  );
}
