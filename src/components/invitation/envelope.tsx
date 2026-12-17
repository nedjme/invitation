"use client";

import { motion, useAnimate, useReducedMotion } from "framer-motion";
import { useCallback, useRef, useState } from "react";
import { Monogram } from "../monogram";
import { WaxSeal } from "../wax-seal";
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

/**
 * A sealed envelope built from layered paper planes:
 * back → letter → pocket (left/right/bottom folds) → top flap → wax seal.
 * Tapping lifts the seal, swings the flap open on its hinge and draws the
 * letter out before handing over to the invitation itself.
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

    animate("[data-hint]", { opacity: 0, y: 8 }, { duration: 0.4 });
    animate("[data-recipient]", { opacity: 0 }, { duration: 0.5 });
    await animate(
      "[data-seal]",
      { scale: [1, 1.1, 0.4], opacity: [1, 1, 0], rotate: [0, -6, -22] },
      { duration: 0.75, ease: SILK },
    );
    animate("[data-flap]", { zIndex: 1 }, { delay: 0.42, duration: 0 });
    await animate("[data-flap]", { rotateX: 180 }, { duration: 0.95, ease: HINGE });
    await animate("[data-letter]", { y: "-58%" }, { duration: 1.05, ease: SILK });
    animate("[data-envelope]", { y: 40, opacity: 0 }, { duration: 0.9, ease: SILK });
    await animate("[data-letter]", { y: "-64%", scale: 1.06 }, { duration: 0.7, ease: SILK });
    await animate(scope.current, { opacity: 0 }, { duration: 0.7, ease: "easeInOut" });
    onOpened();
  }, [animate, onOpened, onOpenStart, reduce, scope]);

  return (
    <div
      ref={scope}
      className="paper-grain fixed inset-0 z-40 flex flex-col items-center justify-center overflow-hidden bg-paper px-6"
      style={{
        backgroundImage:
          "radial-gradient(120% 80% at 50% 38%, color-mix(in srgb, var(--champagne) 55%, transparent) 0%, transparent 62%)",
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
        transition={{ duration: 1.4, ease: SILK }}
      >
        <motion.div
          animate={opening || reduce ? undefined : { y: [0, -6, 0] }}
          transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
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
              className="pointer-events-none absolute -bottom-6 left-[8%] right-[8%] h-8 rounded-[50%] bg-[#6b5430]/15 blur-xl"
            />

            {/* back of the envelope */}
            <div
              data-envelope
              className="absolute inset-0 rounded-[3px]"
              style={{
                background: "linear-gradient(170deg, #e4d4b6 0%, #d9c6a3 100%)",
                boxShadow:
                  "0 30px 60px -30px rgba(80,55,20,.45), 0 12px 24px -16px rgba(80,55,20,.3)",
              }}
            />

            {/* the letter */}
            <div
              data-letter
              className="absolute inset-x-[5%] top-[5%] bottom-[6%] z-[2] flex flex-col items-center justify-center rounded-[2px] bg-paper"
              style={{ boxShadow: "0 1px 3px rgba(80,55,20,.15)" }}
            >
              <div className="absolute inset-[6px] border border-line" />
              <Monogram size={64} />
              <span className="eyebrow mt-3 text-[0.55rem]">Invitation</span>
            </div>

            {/* pocket: left, right and bottom folds */}
            <div data-envelope className="absolute inset-0 z-[3]" style={{ filter: "drop-shadow(1px 0 1.5px rgba(80,55,20,.12))" }}>
              <div
                className="absolute inset-0"
                style={{
                  clipPath: "polygon(0 0, 52% 54%, 0 100%)",
                  background: "linear-gradient(100deg, #efe3cc, #e9dbc0)",
                }}
              />
            </div>
            <div data-envelope className="absolute inset-0 z-[3]" style={{ filter: "drop-shadow(-1px 0 1.5px rgba(80,55,20,.12))" }}>
              <div
                className="absolute inset-0"
                style={{
                  clipPath: "polygon(100% 0, 48% 54%, 100% 100%)",
                  background: "linear-gradient(260deg, #ecdfc6, #e6d7ba)",
                }}
              />
            </div>
            <div data-envelope className="absolute inset-0 z-[3]" style={{ filter: "drop-shadow(0 -2px 2px rgba(80,55,20,.12))" }}>
              <div
                className="absolute inset-0 rounded-b-[3px]"
                style={{
                  clipPath: "polygon(0 100%, 50% 44%, 100% 100%)",
                  background: "linear-gradient(0deg, #f3e9d6, #ece0c8)",
                }}
              />
            </div>

            {/* recipient, handwritten */}
            <span
              data-recipient
              className="absolute inset-x-0 bottom-[9%] z-[4] text-center font-script text-[clamp(1.35rem,5.4vw,2rem)] leading-none text-gold-deep/90"
            >
              {t.envelopeFor ? `${t.envelopeFor} ` : ""}
              {recipient}
            </span>

            {/* top flap — hinged along the top edge */}
            <motion.div
              data-flap
              className="absolute inset-x-0 top-0 z-[5] h-[58%]"
              style={{ transformOrigin: "50% 0%", transformStyle: "preserve-3d" }}
            >
              <div className="absolute inset-0" style={{ filter: "drop-shadow(0 3px 3px rgba(80,55,20,.18))" }}>
                <div
                  className="absolute inset-0"
                  style={{
                    clipPath: "polygon(0 0, 100% 0, 50% 100%)",
                    background: "linear-gradient(180deg, #e8dabf 0%, #ddcbaa 100%)",
                  }}
                />
              </div>
            </motion.div>

            {/* wax seal at the flap's tip */}
            <div
              data-seal
              className="absolute left-1/2 top-[58%] z-[6] -translate-x-1/2 -translate-y-1/2 transition-transform duration-500 ease-out group-hover:scale-[1.04]"
            >
              <WaxSeal size={78} className="h-[clamp(64px,17vw,92px)] w-[clamp(64px,17vw,92px)]" />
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
