"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useCallback, useEffect, useRef } from "react";
import type { Dict } from "@/lib/i18n";

/** A photograph lifted up to look at closely; swipe or use the arrows for the others. */
export function Lightbox({
  photos,
  index,
  turn,
  t,
  onIndex,
  onClose,
}: {
  photos: { url: string }[];
  index: number;
  turn: number;
  t: Dict;
  onIndex: (i: number) => void;
  onClose: () => void;
}) {
  const n = photos.length;
  const go = useCallback((d: number) => onIndex((index + d + n) % n), [index, n, onIndex]);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [go, onClose]);

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={`${t.photo} ${index + 1} / ${n}`}
      className="fixed inset-0 z-[55] flex items-center justify-center px-4 py-16"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.35 } }}
      onClick={onClose}
    >
      <div className="absolute inset-0 bg-[#1d2820]/85 backdrop-blur-[3px]" />
      <AnimatePresence mode="popLayout" initial={true}>
        <motion.figure
          key={index}
          className="relative bg-[#fbf9f4] p-[min(3vw,14px)] pb-[min(10vw,46px)] shadow-[0_50px_80px_-30px_rgba(0,0,0,.7)]"
          style={{ width: "min(88vw, 30rem, calc((100svh - 9rem) * .8))" }}
          initial={{ opacity: 0, scale: 0.72, rotate: turn, y: 50 }}
          animate={{ opacity: 1, scale: 1, rotate: 0, y: 0 }}
          exit={{ opacity: 0, scale: 0.9, y: -20, transition: { duration: 0.3 } }}
          transition={{ type: "spring", stiffness: 160, damping: 20 }}
          drag={n > 1 ? "x" : false}
          dragSnapToOrigin
          dragElastic={0.5}
          onDragEnd={(_, info) => {
            if (info.offset.x < -70) go(1);
            else if (info.offset.x > 70) go(-1);
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed URLs */}
          <img src={photos[index].url} alt="" draggable={false} className="aspect-[4/5] w-full object-cover" />
        </motion.figure>
      </AnimatePresence>

      <p className="pointer-events-none absolute bottom-[max(1.5rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 font-sans text-[0.62rem] font-medium tracking-[0.3em] text-[#f2e8cf]/70">
        {index + 1} / {n}
      </p>
      <button
        ref={closeRef}
        type="button"
        onClick={onClose}
        className="absolute top-[max(1rem,env(safe-area-inset-top))] right-4 rounded-full border border-[#c5a66d]/50 px-4 py-2 font-sans text-[0.6rem] font-medium tracking-[0.28em] text-[#f2e8cf] uppercase"
      >
        {t.close}
      </button>
      {n > 1 && (
        <>
          <button
            type="button"
            aria-label="←"
            onClick={(e) => {
              e.stopPropagation();
              go(-1);
            }}
            className="absolute top-1/2 left-3 hidden h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border border-[#c5a66d]/40 text-xl text-[#f2e8cf] sm:flex"
          >
            ‹
          </button>
          <button
            type="button"
            aria-label="→"
            onClick={(e) => {
              e.stopPropagation();
              go(1);
            }}
            className="absolute top-1/2 right-3 hidden h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border border-[#c5a66d]/40 text-xl text-[#f2e8cf] sm:flex"
          >
            ›
          </button>
        </>
      )}
    </motion.div>
  );
}
