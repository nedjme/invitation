"use client";

import { motion, useAnimate, useReducedMotion } from "framer-motion";
import { useCallback, useRef, useState } from "react";
import { Monogram } from "../monogram";
import { BrassSeal } from "../brass-seal";
import { Zellige } from "../ornaments";
import type { Dict } from "@/lib/i18n";

const SILK = [0.22, 1, 0.36, 1] as const;
const HINGE = [0.65, 0, 0.35, 1] as const;

interface EnvelopeProps {
  recipient: string;
  dateLabel: string;
  t: Dict;
  onOpened: () => void;
  onOpenStart?: () => void;
}

// The flap is a softly pointed arch, cut from a 300 × 116 box.
// Slightly convex shoulders so the flap always covers the side folds.
const FLAP = "M0 0 H300 V6 C 268 56, 178 80, 150 116 C 122 80, 32 56, 0 6 Z";
const FLAP_MASK = {
  maskImage: `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 300 116' preserveAspectRatio='none'><path d='${FLAP}'/></svg>")`,
  maskSize: "100% 100%",
  WebkitMaskImage: `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 300 116' preserveAspectRatio='none'><path d='${FLAP}'/></svg>")`,
  WebkitMaskSize: "100% 100%",
} as const;
const FLAP_EDGE = "M0 6 C 32 56, 122 80, 150 116 C 178 80, 268 56, 300 6";

/** Olive paper planes, embossed tone-on-tone with a zellige pattern. */
function Emboss({ size = 38 }: { size?: number }) {
  return (
    <>
      <Zellige color="#0f1a13" opacity={0.22} size={size} className="translate-y-[0.6px]" />
      <Zellige color="#c5a66d" opacity={0.13} size={size} />
    </>
  );
}

/**
 * A sealed envelope in deep olive paper, built from layered planes:
 * back → letter → pocket (left/right/bottom folds) → ogee flap → brass seal.
 * Tapping lifts the seal, swings the flap open on its hinge (revealing a
 * limestone liner) and slowly draws the letter out.
 */
export function Envelope({ recipient, dateLabel, t, onOpened, onOpenStart }: EnvelopeProps) {
  const [scope, animate] = useAnimate();
  const reduce = useReducedMotion();
  const [opening, setOpening] = useState(false);
  const started = useRef(false);

  const open = useCallback(async () => {
    if (started.current) return;
    started.current = true;
    setOpening(true);
    onOpenStart?.();

    if (reduce) {
      await animate(scope.current, { opacity: 0 }, { duration: 0.4 });
      onOpened();
      return;
    }

    animate("[data-hint]", { opacity: 0, y: 8 }, { duration: 0.6 });
    animate("[data-recipient]", { opacity: 0 }, { duration: 0.8 });
    // the seal is pressed, then lifts away
    await animate(
      "[data-seal]",
      { scale: [1, 0.94, 1.08, 0.6], opacity: [1, 1, 1, 0], y: [0, 2, -10, -34] },
      { duration: 1.1, ease: SILK, times: [0, 0.18, 0.5, 1] },
    );
    // past 90° the flap passes behind the letter
    animate("[data-flap]", { zIndex: 1 }, { delay: 0.8, duration: 0 });
    await animate("[data-flap]", { rotateX: 180 }, { duration: 1.6, ease: HINGE });
    await animate("[data-letter]", { y: "-58%" }, { duration: 1.6, ease: SILK });
    animate("[data-envelope]", { y: 48, opacity: 0 }, { duration: 1.3, ease: SILK });
    await animate("[data-letter]", { y: "-64%", scale: 1.05 }, { duration: 1.1, ease: SILK });
    await animate(scope.current, { opacity: 0 }, { duration: 0.9, ease: "easeInOut" });
    onOpened();
  }, [animate, onOpened, onOpenStart, reduce, scope]);

  return (
    <div
      ref={scope}
      className="paper-grain fixed inset-0 z-40 flex flex-col items-center justify-center overflow-hidden bg-paper px-6"
      style={{
        backgroundImage:
          "radial-gradient(120% 80% at 50% 40%, color-mix(in srgb, var(--paper-deep) 70%, transparent) 0%, transparent 65%)",
      }}
    >
      <motion.p
        className="eyebrow mb-10 text-center sm:mb-14"
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 1.2, delay: 0.2, ease: SILK }}
        data-hint
      >
        {dateLabel}
      </motion.p>

      <motion.div
        initial={{ opacity: 0, y: 30, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 1.8, ease: SILK }}
      >
        <motion.div
          animate={opening || reduce ? undefined : { y: [0, -5, 0] }}
          transition={{ duration: 7, repeat: Infinity, ease: "easeInOut" }}
        >
          <button
            type="button"
            onClick={open}
            disabled={opening}
            aria-label={t.openInvitation}
            className="group relative block cursor-pointer outline-none"
            style={{
              width: "min(86vw, 520px)",
              aspectRatio: "1.5 / 1",
              perspective: 1400,
            }}
          >
            {/* soft contact shadow */}
            <div
              data-envelope
              className="pointer-events-none absolute -bottom-6 left-[8%] right-[8%] h-8 rounded-[50%] bg-[#1d2a21]/25 blur-xl"
            />

            {/* back of the envelope: the shadowed interior */}
            <div
              data-envelope
              className="absolute inset-0 rounded-[3px] bg-[#2b3b30]"
              style={{ boxShadow: "0 34px 60px -30px rgba(24,34,27,.6), 0 12px 24px -16px rgba(24,34,27,.4)" }}
            />

            {/* the letter */}
            <div
              data-letter
              className="absolute inset-x-[5%] top-[5%] bottom-[6%] z-[2] flex flex-col items-center justify-center rounded-[2px] bg-paper"
              style={{ boxShadow: "0 1px 3px rgba(24,34,27,.25)" }}
            >
              <div className="absolute inset-[6px] border border-line" />
              <Monogram size={70} />
              <span className="eyebrow mt-2 text-[0.55rem]">Invitation</span>
            </div>

            {/* pocket: left, right and bottom folds */}
            <div data-envelope className="absolute inset-0 z-[3]" style={{ filter: "drop-shadow(1px 0 2px rgba(15,24,18,.35))" }}>
              <div
                className="absolute inset-0 overflow-hidden"
                style={{ clipPath: "polygon(0 0, 52% 54%, 0 100%)", background: "linear-gradient(100deg, #3b5143, #354a3c)" }}
              >
                <Emboss />
              </div>
            </div>
            <div data-envelope className="absolute inset-0 z-[3]" style={{ filter: "drop-shadow(-1px 0 2px rgba(15,24,18,.35))" }}>
              <div
                className="absolute inset-0 overflow-hidden"
                style={{ clipPath: "polygon(100% 0, 48% 54%, 100% 100%)", background: "linear-gradient(260deg, #384d40, #33463a)" }}
              >
                <Emboss />
              </div>
            </div>
            <div data-envelope className="absolute inset-0 z-[3]" style={{ filter: "drop-shadow(0 -2px 3px rgba(15,24,18,.35))" }}>
              <div
                className="absolute inset-0 overflow-hidden rounded-b-[3px]"
                style={{ clipPath: "polygon(0 100%, 50% 44%, 100% 100%)", background: "linear-gradient(0deg, #3e5546, #384d40)" }}
              >
                <Emboss />
                <div className="absolute inset-x-[2.5%] bottom-[4%] h-px bg-[#c5a66d]/35" />
              </div>
            </div>

            {/* recipient */}
            <span data-recipient className="absolute inset-x-0 bottom-[8%] z-[4] flex flex-col items-center gap-1.5 px-6">
              {t.envelopeFor && (
                <span className="eyebrow-light text-[0.52rem] opacity-80">{t.envelopeFor}</span>
              )}
              <span className="font-serif text-[clamp(1.3rem,5.2vw,1.85rem)] leading-none font-light italic text-paper">
                {recipient}
              </span>
            </span>

            {/* top flap — hinged along the top edge; a liner on its inner face */}
            <motion.div
              data-flap
              className="absolute inset-x-0 top-0 z-[5] h-[58%]"
              style={{ transformOrigin: "50% 0%", transformStyle: "preserve-3d" }}
            >
              <div
                className="absolute inset-0"
                style={{ backfaceVisibility: "hidden", filter: "drop-shadow(0 4px 4px rgba(15,24,18,.4))" }}
              >
                <svg viewBox="0 0 300 116" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible">
                  <defs>
                    <linearGradient id="flap-olive" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0" stopColor="#3c5345" />
                      <stop offset="1" stopColor="#34483b" />
                    </linearGradient>
                  </defs>
                  <path d={FLAP} fill="url(#flap-olive)" />
                  <path d={FLAP_EDGE} fill="none" stroke="#c5a66d" strokeOpacity={0.55} strokeWidth={0.8} vectorEffect="non-scaling-stroke" />
                </svg>
                <div className="absolute inset-0 overflow-hidden" style={FLAP_MASK}>
                  <Emboss />
                </div>
              </div>
              <div
                className="absolute inset-0"
                style={{ backfaceVisibility: "hidden", transform: "rotateX(180deg)" }}
              >
                <svg viewBox="0 0 300 116" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
                  <path d={FLAP} fill="#34483b" />
                </svg>
                <div className="absolute inset-x-[2.5%] top-[4%] bottom-[7%] overflow-hidden bg-paper-deep" style={FLAP_MASK}>
                  <Zellige color="#c5a66d" opacity={0.4} size={30} />
                </div>
              </div>
            </motion.div>

            {/* brass seal at the flap's point */}
            <div
              data-seal
              className="absolute left-1/2 top-[58%] z-[6] -translate-x-1/2 -translate-y-1/2 transition-transform duration-700 ease-out group-hover:scale-[1.03]"
            >
              <BrassSeal size={78} className="h-[clamp(64px,17vw,92px)] w-[clamp(64px,17vw,92px)]" />
            </div>
          </button>
        </motion.div>
      </motion.div>

      <motion.div
        data-hint
        className="mt-14 flex flex-col items-center gap-3 sm:mt-16"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 1.2, delay: 1 }}
      >
        <button
          type="button"
          onClick={open}
          className="font-serif text-xl font-light italic text-ink transition-colors hover:text-accent"
        >
          {t.openInvitation}
        </button>
        <span className="relative block h-8 w-px overflow-hidden bg-line">
          <motion.span
            className="absolute inset-x-0 top-0 h-3 bg-gold"
            animate={reduce ? undefined : { y: ["-100%", "260%"] }}
            transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
          />
        </span>
        <span className="eyebrow text-[0.6rem] opacity-70">{t.tapToOpen}</span>
      </motion.div>
    </div>
  );
}
