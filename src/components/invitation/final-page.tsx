"use client";

import { motion, useReducedMotion } from "framer-motion";
import { useEffect } from "react";
import type { Dict } from "@/lib/i18n";
import type { InvitationView } from "@/lib/invitation-view";
import { formatDate, formatDotted } from "@/lib/time";
import type { Lang } from "@/lib/types";
import { useSound } from "../audio/sound";
import { AnimatedEmblem, EMBLEM_TIMING, Rosette } from "../brand/animated-emblem";
import { Particles } from "../fx/particles";
import { SplitText } from "../fx/split-text";

const SILK = [0.22, 1, 0.36, 1] as const;

interface FinalPageProps {
  name: string;
  accepted: boolean;
  view: InvitationView;
  lang: Lang;
  t: Dict;
  onClose: () => void;
}

/**
 * The last scene, right after a reply is sent: back into the olive night,
 * the emblem assembling one final time above a few words from the couple.
 */
export function FinalPage({ name, accepted, view, lang, t, onClose }: FinalPageProps) {
  const reduce = useReducedMotion();
  const { play } = useSound();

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

  // the confirmation chord lands as the emblem locks together
  useEffect(() => {
    const ms = accepted ? (0.2 + EMBLEM_TIMING.interlock) * 1000 : 300;
    const id = window.setTimeout(() => play(accepted ? "confirm" : "paper"), ms);
    return () => window.clearTimeout(id);
  }, [accepted, play]);

  const day = formatDate(view.date, lang, { day: "numeric", month: "long" });
  const fade = (delay: number) => ({
    initial: { opacity: 0, y: reduce ? 0 : 10, filter: reduce ? "none" : "blur(6px)" },
    animate: { opacity: 1, y: 0, filter: reduce ? "none" : "blur(0px)" },
    transition: { duration: reduce ? 0.5 : 1.4, delay: reduce ? 0 : delay, ease: SILK },
  });
  const base = accepted ? 3.4 : 2.6;

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={t.thankYou}
      className="plaster-dark fixed inset-0 z-50 flex overflow-y-auto px-5 py-12 text-[#f2e8cf]"
      style={{ background: "radial-gradient(120% 90% at 50% 38%, #3a5041 0%, #2c3d32 45%, #1a251e 100%)" }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.7 } }}
      transition={{ duration: 0.9 }}
    >
      <Particles density={accepted ? 0.8 : 0.4} still={!!reduce} className="!fixed" />
      <div aria-hidden className="pointer-events-none fixed top-[38%] left-1/2 h-[150vmax] w-[150vmax] -translate-x-1/2 -translate-y-1/2 opacity-[0.07]">
        <div className="slow-spin h-full w-full">
          <Rosette play className="h-full w-full" stroke="#c5a66d" speed={1.6} weight={0.7} />
        </div>
      </div>

      <div className="relative m-auto flex w-full max-w-lg flex-col items-center text-center">
        <div className="relative h-[min(46vw,200px)] w-[min(46vw,200px)]">
          {accepted && !reduce && (
            <motion.div
              aria-hidden
              className="absolute top-1/2 left-1/2 h-[260%] w-[260%] -translate-x-1/2 -translate-y-1/2 rounded-full"
              style={{ background: "radial-gradient(circle, rgba(236,212,160,.4), rgba(197,166,109,.1) 40%, transparent 68%)" }}
              initial={{ scale: 0.2, opacity: 0 }}
              animate={{ scale: 1, opacity: [0, 1, 0.55] }}
              transition={{ duration: 3.2, delay: EMBLEM_TIMING.interlock, ease: SILK }}
            />
          )}
          <AnimatedEmblem play size="100%" detail="medium" speed={accepted ? 1 : 0.8} />
        </div>

        <motion.p {...fade(base - 0.6)} className="eyebrow-light mt-10">
          {t.thankYou}, {name}
        </motion.p>

        {accepted ? (
          <>
            <h2 className="mt-6 font-serif text-[clamp(2rem,8.4vw,3.1rem)] leading-[1.12] font-light">
              <SplitText text={t.finalHeadline(day)} play mode="focus" delay={reduce ? 0 : base} stagger={0.018} duration={1.1} />
            </h2>
            <motion.p {...fade(base + 1.6)} className="mx-auto mt-7 max-w-sm font-serif text-[1.25rem] leading-relaxed font-light text-[#f2e8cf]/80 italic">
              {t.finalThanks}
            </motion.p>
          </>
        ) : (
          <motion.p {...fade(base)} className="mx-auto mt-6 max-w-sm font-serif text-[1.35rem] leading-relaxed font-light text-[#f2e8cf]/85 italic">
            {t.thanksDeclined}
          </motion.p>
        )}

        <motion.div {...fade(base + (accepted ? 2.2 : 0.8))} className="mt-10 flex flex-col items-center">
          <span className="h-px w-16 bg-gradient-to-r from-transparent via-[#c5a66d] to-transparent" />
          <p className="mt-6 font-serif text-[1.7rem] leading-tight font-light italic">
            {view.partnerOneFirst} <span className="text-[#d9a77f]">&amp;</span> {view.partnerTwoFirst}
          </p>
          <p className="eyebrow-light mt-3">{formatDotted(view.date)}</p>
        </motion.div>

        <motion.button
          type="button"
          onClick={onClose}
          className="mt-12 font-sans text-[0.64rem] font-medium tracking-[0.3em] text-[#f2e8cf]/60 uppercase underline decoration-[#c5a66d]/40 underline-offset-8 transition hover:text-[#f2e8cf]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: reduce ? 0.3 : base + 2.8 }}
        >
          {t.backToInvitation}
        </motion.button>
      </div>
    </motion.div>
  );
}
