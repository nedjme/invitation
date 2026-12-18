"use client";

import { motion, useReducedMotion } from "framer-motion";

const SILK = [0.22, 1, 0.36, 1] as const;

/**
 * Text revealed letter by letter. "rise" slides each letter up out of a mask;
 * "focus" brings it from a soft blur into focus while the tracking settles.
 * Screen readers get the plain text once.
 */
export function SplitText({
  text,
  play = true,
  mode = "rise",
  delay = 0,
  stagger = 0.035,
  duration = 1.1,
  className = "",
  letterClassName = "",
  inView = false,
}: {
  text: string;
  play?: boolean;
  mode?: "rise" | "focus";
  delay?: number;
  stagger?: number;
  duration?: number;
  className?: string;
  letterClassName?: string;
  /** Start when scrolled into view instead of on `play`. */
  inView?: boolean;
}) {
  const reduce = useReducedMotion();
  const words = text.split(" ");
  let n = 0;

  const hidden = mode === "rise" ? { y: "108%", opacity: 1 } : { opacity: 0, filter: "blur(10px)", y: "0.18em" };
  const shown = mode === "rise" ? { y: "0%", opacity: 1 } : { opacity: 1, filter: "blur(0px)", y: "0em" };

  const trigger = reduce
    ? { initial: false as const, animate: "in" }
    : inView
      ? { initial: "out", whileInView: "in", viewport: { once: true, margin: "0px 0px -10% 0px" } }
      : { initial: "out", animate: play ? "in" : "out" };

  return (
    <motion.span className={className} aria-label={text} role="text" {...trigger}>
      {words.map((word, wi) => (
        <span key={wi} aria-hidden className="inline-block whitespace-nowrap">
          {Array.from(word).map((ch) => {
            const i = n++;
            return (
              <span key={i} className={`inline-block ${mode === "rise" ? "overflow-hidden pb-[0.08em] align-bottom" : ""}`}>
                <motion.span
                  className={`inline-block ${letterClassName}`}
                  variants={{ out: hidden, in: shown }}
                  transition={{ duration, delay: delay + i * stagger, ease: SILK }}
                >
                  {ch}
                </motion.span>
              </span>
            );
          })}
          {wi < words.length - 1 && <span className="inline-block">&nbsp;</span>}
        </span>
      ))}
    </motion.span>
  );
}
