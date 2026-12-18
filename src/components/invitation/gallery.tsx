"use client";

import {
  AnimatePresence,
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  useVelocity,
  type MotionValue,
} from "framer-motion";
import { useCallback, useEffect, useRef, useState } from "react";
import { onTilt } from "@/lib/fx/tilt";
import type { Dict } from "@/lib/i18n";
import { useSound } from "../audio/sound";
import { SplitText } from "../fx/split-text";
import { Reveal } from "./reveal";

const SILK = [0.22, 1, 0.36, 1] as const;

// a hand-scattered look that is the same on every visit
const TURN = [-6.5, 4.5, -2.5, 7, -4.5, 3, -7.5, 5.5, -3.5, 6.5];
const NUDGE = [
  [-4, 6],
  [5, -4],
  [-2, -6],
  [6, 5],
  [-6, -2],
  [3, 7],
  [-3, 4],
  [4, -6],
];

/**
 * The couple's photographs as real prints left on a table: they can be
 * pushed and tossed around (sideways on phones, so the page still scrolls),
 * catch a glare as they move or as the phone tilts, and a tap lifts one up
 * to look at closely.
 */
export function Gallery({ photos, t }: { photos: { url: string }[]; t: Dict }) {
  const reduce = !!useReducedMotion();
  const table = useRef<HTMLDivElement>(null);
  const [order, setOrder] = useState<number[]>(() => photos.map((_, i) => i));
  const [open, setOpen] = useState<number | null>(null);
  const [coarse, setCoarse] = useState(false);
  const { play } = useSound();

  // the light on the table follows the phone's tilt
  const tiltX = useMotionValue(0);
  useEffect(() => {
    setCoarse(window.matchMedia("(pointer: coarse)").matches);
    return onTilt(({ x }) => tiltX.set(x));
  }, [tiltX]);

  const raise = useCallback((i: number) => setOrder((o) => [...o.filter((k) => k !== i), i]), []);

  if (photos.length === 0) return null;
  const n = photos.length;

  return (
    // overflow-x: clip keeps the scattered prints from widening the page on phones
    <section className="overflow-x-clip py-24 sm:py-32">
      <Reveal className="px-6 text-center">
        <p className="eyebrow">{t.gallery}</p>
        <h2 className="mt-4 font-serif text-[2.1rem] leading-tight font-light text-ink sm:text-5xl">
          <SplitText text={t.galleryTitle} inView stagger={0.025} />
        </h2>
      </Reveal>

      <div
        ref={table}
        className="relative mx-auto mt-14 flex w-[min(100%,64rem)] flex-wrap justify-center px-[3vw] pb-6 sm:px-8"
        style={{ perspective: 1400 }}
      >
        {photos.map((p, i) => (
          <Print
            key={p.url}
            url={p.url}
            index={i}
            count={n}
            z={order.indexOf(i)}
            table={table}
            drag={reduce ? false : coarse ? "x" : true}
            tiltX={tiltX}
            reduce={reduce}
            label={`${t.photo} ${i + 1} / ${n}`}
            onLift={() => {
              raise(i);
              play("paper");
            }}
            onOpen={() => {
              raise(i);
              play("paper");
              setOpen(i);
            }}
          />
        ))}
      </div>

      {n > 1 && !reduce && (
        <Reveal delay={0.3}>
          <p className="mt-10 text-center font-serif text-base text-taupe italic">{t.galleryHint}</p>
        </Reveal>
      )}

      <AnimatePresence>
        {open !== null && (
          <Lightbox
            photos={photos}
            index={open}
            turn={TURN[open % TURN.length]}
            t={t}
            onIndex={(i) => {
              play("paper");
              setOpen(i);
            }}
            onClose={() => setOpen(null)}
          />
        )}
      </AnimatePresence>
    </section>
  );
}

function Print({
  url,
  index,
  count,
  z,
  table,
  drag,
  tiltX,
  reduce,
  label,
  onLift,
  onOpen,
}: {
  url: string;
  index: number;
  count: number;
  z: number;
  table: React.RefObject<HTMLDivElement | null>;
  drag: boolean | "x";
  tiltX: MotionValue<number>;
  reduce: boolean;
  label: string;
  onLift: () => void;
  onOpen: () => void;
}) {
  const turn = count === 1 ? -2 : TURN[index % TURN.length];
  const [nx, ny] = count === 1 ? [0, 0] : NUDGE[index % NUDGE.length];
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const [lifted, setLifted] = useState(false);
  // a toss must not count as a tap
  const dragged = useRef(false);

  // a print swings a little as it is pushed, and settles when let go
  const vx = useVelocity(x);
  const swing = useSpring(useTransform(vx, [-1800, 1800], [-9, 9], { clamp: true }), { stiffness: 220, damping: 18 });
  const rotate = useTransform(swing, (s) => turn + s);

  // a glare slides across the gloss with the movement, the pointer and the tilt
  const rest = 50 + ((index * 23) % 50) - 25;
  const hover = useMotionValue(rest);
  const gx = useTransform(() => hover.get() + x.get() / 5 + tiltX.get() * 45);
  const glare = useMotionTemplate`linear-gradient(112deg, transparent calc(${gx}% - 34%), rgba(255,255,255,.34) calc(${gx}% - 8%), rgba(255,255,255,.05) calc(${gx}% + 6%), transparent calc(${gx}% + 22%))`;

  return (
    <motion.div
      className="relative -mx-[2vw] -my-[5vw] w-[44vw] sm:-mx-4 sm:-my-6 sm:w-[16rem]"
      style={{ zIndex: lifted ? 50 : 10 + z, left: `${nx}%`, top: `${ny}%` }}
      initial={reduce ? false : { opacity: 0, y: 60, rotate: turn * 2.2, scale: 1.08 }}
      whileInView={{ opacity: 1, y: 0, rotate: 0, scale: 1 }}
      viewport={{ once: true, margin: "0px 0px -12% 0px" }}
      transition={{ duration: 1.2, delay: 0.1 + (index % 4) * 0.12, ease: SILK }}
    >
      <motion.button
        type="button"
        aria-label={label}
        className="group relative block w-full cursor-grab bg-[#fbf9f4] p-[5%] pb-[13%] text-left outline-none focus-visible:ring-2 focus-visible:ring-gold active:cursor-grabbing"
        style={{
          x,
          y,
          rotate,
          boxShadow: lifted
            ? "0 40px 50px -22px rgba(44,32,20,.5), 0 8px 14px -6px rgba(44,32,20,.25)"
            : "0 16px 26px -16px rgba(44,32,20,.45), 0 2px 4px rgba(44,32,20,.12)",
          transition: "box-shadow .5s",
        }}
        drag={drag}
        dragConstraints={table}
        dragElastic={0.12}
        dragTransition={{ power: 0.28, timeConstant: 320, bounceStiffness: 260, bounceDamping: 22 }}
        whileDrag={{ scale: 1.05 }}
        whileHover={reduce ? undefined : { scale: 1.015 }}
        onPointerDown={() => {
          dragged.current = false;
        }}
        onDragStart={() => {
          dragged.current = true;
          setLifted(true);
          onLift();
        }}
        onDragEnd={() => setLifted(false)}
        onTap={() => {
          if (!dragged.current) onOpen();
        }}
        onKeyDown={(e) => e.key === "Enter" && onOpen()}
        onPointerMove={(e) => {
          if (e.pointerType !== "mouse") return;
          const r = e.currentTarget.getBoundingClientRect();
          hover.set(((e.clientX - r.left) / r.width) * 100);
        }}
        onPointerLeave={() => hover.set(rest)}
      >
        <div className="relative aspect-[4/5] overflow-hidden bg-paper-deep">
          {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed URLs */}
          <img src={url} alt="" loading="lazy" decoding="async" draggable={false} className="h-full w-full object-cover" />
          {/* the paper's slight inner shadow, then the gloss */}
          <span aria-hidden className="pointer-events-none absolute inset-0 shadow-[inset_0_0_0_1px_rgba(0,0,0,.06),inset_0_0_18px_rgba(40,28,14,.12)]" />
          {!reduce && <motion.span aria-hidden className="pointer-events-none absolute inset-0" style={{ background: glare }} />}
        </div>
      </motion.button>
    </motion.div>
  );
}

function Lightbox({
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
