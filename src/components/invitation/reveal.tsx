"use client";

import { motion, type HTMLMotionProps } from "framer-motion";

const EASE = [0.22, 1, 0.36, 1] as const;

/** Gentle fade-and-rise as a block scrolls into view. */
export function Reveal({
  delay = 0,
  y = 22,
  children,
  ...rest
}: { delay?: number; y?: number } & HTMLMotionProps<"div">) {
  return (
    <motion.div
      initial={{ opacity: 0, y, filter: "blur(4px)" }}
      whileInView={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      viewport={{ once: true, margin: "0px 0px -12% 0px" }}
      transition={{ duration: 1.1, delay, ease: EASE }}
      {...rest}
    >
      {children}
    </motion.div>
  );
}

export function Diamond({ className = "" }: { className?: string }) {
  return (
    <div className={`rule-diamond ${className}`} aria-hidden>
      <svg width="7" height="7" viewBox="0 0 10 10">
        <path d="M5 0 L10 5 L5 10 L0 5 Z" fill="currentColor" />
      </svg>
    </div>
  );
}

export function SectionTitle({ eyebrow, title }: { eyebrow: string; title?: string }) {
  return (
    <Reveal className="mb-10 text-center">
      <p className="eyebrow">{eyebrow}</p>
      {title && (
        <h2 className="mt-4 font-serif text-[2.1rem] leading-tight font-light text-ink sm:text-5xl">
          {title}
        </h2>
      )}
    </Reveal>
  );
}
