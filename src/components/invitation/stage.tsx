"use client";

import { AnimatePresence, motion, useReducedMotion, type Variants } from "framer-motion";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { DEFAULT_MESSAGE_EN, DEFAULT_MESSAGE_FR } from "@/lib/config";
import { fillTemplate, frenchSpacing, type Dict } from "@/lib/i18n";
import type { InvitationView } from "@/lib/invitation-view";
import { dateParts, formatDotted, formatLongDate, formatTime, toRoman } from "@/lib/time";
import type { Lang, PublicGuest } from "@/lib/types";
import { useSound } from "../audio/sound";
import { Emblem } from "../brand/emblem";
import { Particles } from "../fx/particles";
import { Star8 } from "../ornaments";
import { threads, type Formation, type Rect, type Tone } from "../threads/field";
import { Countdown } from "./countdown";
import { Lightbox } from "./gallery";
import { Guestbook } from "./guestbook";
import { RsvpSection, type Sigil } from "./rsvp";

const SILK = [0.22, 1, 0.36, 1] as const;
const IVORY = "#f2e8cf";

type SceneId = "cover" | "letter" | "moments" | "day" | "ceremony" | "evening" | "answer" | "guestbook";
type Scene = {
  id: SceneId;
  tone: Tone;
  /** The title the next button shows on the way here. */
  title: string;
  /** What the threads become in this scene, around its frame. */
  form: (r: Rect) => Formation;
  /** The scenery behind it. */
  ground: string;
};

/** "Nedjm Eddine Farah" → ["Nedjm Eddine", "Farah"]. */
function splitName(full: string, first: string): [string, string] {
  return [first, full.trim().slice(first.length).trim()];
}

/* ── the pieces each scene is made of ───────────────────────────────────── */

// content rises into place once the threads have begun to settle
const rise: Variants = {
  off: { opacity: 0, y: 16, filter: "blur(6px)", transition: { duration: 0.35 } },
  on: (d: number = 0) => ({ opacity: 1, y: 0, filter: "blur(0px)", transition: { duration: 1.2, delay: 0.75 + d, ease: SILK } }),
};

// with reduced motion: a short, plain fade
const fade: Variants = {
  off: { opacity: 0, transition: { duration: 0.2 } },
  on: { opacity: 1, transition: { duration: 0.4, delay: 0.2 } },
};

function In({ d = 0, className = "", children }: { d?: number; className?: string; children: ReactNode }) {
  const reduce = useReducedMotion();
  return (
    <motion.div variants={reduce ? fade : rise} custom={d} className={className}>
      {children}
    </motion.div>
  );
}

function Heading({ n, title, lead, tone, d = 0 }: { n: number; title: string; lead?: string; tone: Tone; d?: number }) {
  const dark = tone === "dark";
  return (
    <In d={d} className="text-center">
      <p className={`flex items-center justify-center gap-3 ${dark ? "eyebrow-light" : "eyebrow"}`}>
        <span className={dark ? "text-[#ddcb9f]" : "text-gold"}>
          <Star8 size={9} filled />
        </span>
        {toRoman(n)}
        <span className={dark ? "text-[#ddcb9f]" : "text-gold"}>
          <Star8 size={9} filled />
        </span>
      </p>
      <h2 className={`mt-3 font-serif text-[clamp(2rem,7vw,2.9rem)] leading-[1.05] font-light italic ${dark ? "text-[#f6ecd2]" : "text-ink"}`}>
        {title}
      </h2>
      {lead && (
        <p className={`mx-auto mt-3 max-w-[22rem] font-serif text-[1.05rem] leading-snug italic sm:text-lg ${dark ? "text-[#f2e8cf]/70" : "text-ink-soft"}`}>
          {lead}
        </p>
      )}
    </In>
  );
}

const linkCls = (dark: boolean) =>
  `rounded-full border px-6 py-3 font-sans text-[0.6rem] font-medium tracking-[0.28em] uppercase transition-colors duration-500 ${
    dark ? "border-[#c5a66d]/55 text-[#f6ecd2] hover:bg-[#c5a66d]/15" : "border-accent/40 text-accent hover:border-accent hover:bg-accent/5"
  }`;

/* ── the scenes ─────────────────────────────────────────────────────────── */

interface Ctx {
  view: InvitationView;
  t: Dict;
  lang: Lang;
  frame: (el: HTMLElement | null) => void;
}

function Cover({ view, t, frame, greeting }: Ctx & { greeting: string }) {
  const [first1, last1] = splitName(view.partnerOne, view.partnerOneFirst);
  const [first2, last2] = splitName(view.partnerTwo, view.partnerTwoFirst);
  const name = (first: string, last: string) => (
    <span className="block">
      <span className="block text-[clamp(2.3rem,9.5vw,4.4rem)] leading-[1.02]">{first}</span>
      {last && <span className="mt-2 block pl-[0.42em] font-sans text-[0.6rem] font-medium tracking-[0.42em] text-gold-deep uppercase">{last}</span>}
    </span>
  );
  return (
    <div className="flex flex-col items-center text-center">
      <In>
        <p className="eyebrow">
          {t.envelopeFor} {greeting}
        </p>
      </In>
      {/* the threads draw the emblem's star around this */}
      <div ref={frame} className="my-[clamp(2.2rem,6svh,3.4rem)] flex h-[clamp(6.5rem,17svh,8.5rem)] w-[clamp(6.5rem,17svh,8.5rem)] items-center justify-center">
        <In d={0.1}>
          <Emblem size={96} className="drop-shadow-[0_12px_16px_rgba(68,53,47,.18)]" />
        </In>
      </div>
      <In d={0.2}>
        <p className="font-serif text-[1.05rem] text-ink-soft italic sm:text-lg">{t.withLove}</p>
      </In>
      <In d={0.35}>
        <h1 className="mt-4 font-serif font-light text-ink">
          {name(first1, last1)}
          <span className="my-2 block font-serif text-[clamp(1.6rem,6vw,2.4rem)] leading-none text-terracotta italic">&amp;</span>
          {name(first2, last2)}
        </h1>
      </In>
      <In d={0.6} className="mt-6 flex flex-col items-center gap-2">
        <p className="eyebrow">{t.areMarrying}</p>
        <p className="font-serif text-[1.2rem] font-light tracking-[0.12em] text-ink">{formatDotted(view.date)}</p>
      </In>
    </div>
  );
}

function LetterScene({ view, t, lang, frame, greeting, n }: Ctx & { greeting: string; n: number }) {
  const raw =
    (lang === "fr" ? view.message.fr || null : null) ||
    (lang === "en" ? view.message.en : null) ||
    (lang === "fr" ? DEFAULT_MESSAGE_FR : DEFAULT_MESSAGE_EN);
  const text = fillTemplate(raw, {
    date: formatLongDate(view.date, lang),
    time: formatTime(view.time, lang),
    venue: view.venue.name,
    firstName: greeting,
  });
  const paragraphs = (lang === "fr" ? frenchSpacing(text) : text).split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  return (
    <div className="flex w-full flex-col items-center">
      <Heading n={n} title={t.chLetter} tone="light" />
      <div ref={frame} className="relative mt-7 w-full max-w-[36rem]">
        <In d={0.15}>
          <article className="paper-cotton relative px-6 py-8 text-left shadow-[0_30px_60px_-40px_rgba(68,53,47,.5)] sm:px-12 sm:py-12">
            <p className="font-serif text-[1.9rem] leading-none font-light text-accent italic sm:text-[2.3rem]">
              {t.dear ? `${t.dear} ` : ""}
              {greeting},
            </p>
            <div className="mt-5 space-y-3.5 font-serif text-[1.02rem] leading-[1.6] text-ink-soft sm:mt-7 sm:space-y-4 sm:text-[1.18rem]">
              {paragraphs.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
            <div className="mt-6 flex items-center justify-between gap-4 sm:mt-8">
              <div>
                <p className="font-serif text-[0.95rem] text-taupe italic">{t.signature}</p>
                <p className="mt-1 font-serif text-[1.5rem] leading-tight font-light text-ink italic sm:text-[1.8rem]">
                  {view.partnerOneFirst} <span className="text-terracotta">&amp;</span> {view.partnerTwoFirst}
                </p>
              </div>
              <Emblem size={58} variant="embossed" className="shrink-0 opacity-90" />
            </div>
          </article>
        </In>
      </div>
    </div>
  );
}

const PINS = {
  narrow: [0.2, 0.5, 0.8],
  wide: [0.14, 0.32, 0.5, 0.68, 0.86],
};
const TURNS = [-5, 3.5, -2, 4.5, -3.5];

function Moments({ view, t, frame, n, active }: Ctx & { n: number; active: boolean }) {
  const [wide, setWide] = useState(false);
  const [open, setOpen] = useState<number | null>(null);
  const reduce = useReducedMotion();
  const { play } = useSound();
  useEffect(() => {
    const m = window.matchMedia("(min-width: 768px)");
    const f = () => setWide(m.matches);
    f();
    m.addEventListener("change", f);
    return () => m.removeEventListener("change", f);
  }, []);
  const pins = wide ? PINS.wide : PINS.narrow;
  const shown = view.photos.slice(0, pins.length);
  const at = shown.length === pins.length ? pins : shown.map((_, i) => (i + 1) / (shown.length + 1));
  return (
    <div className="flex w-full flex-col items-center">
      <Heading n={n} title={t.chMoments} lead={t.chMomentsLead} tone="light" />
      {/* the line the threads draw, sagging across the screen: prints hang from it */}
      <div ref={frame} className="relative mt-10 h-[clamp(2.2rem,7vw,3.6rem)] w-screen">
        {shown.map((p, i) => {
          const f = at[i];
          return (
            <motion.button
              key={p.url}
              type="button"
              onClick={() => {
                play("paper");
                setOpen(i);
              }}
              aria-label={`${t.photo} ${i + 1}`}
              className="absolute -translate-x-1/2 cursor-zoom-in"
              style={{ left: `${f * 100}%`, top: `${4 * f * (1 - f) * 100}%`, transformOrigin: "50% 0%" }}
              initial={false}
              animate={
                active
                  ? { opacity: 1, y: 0, rotate: reduce ? TURNS[i] : [TURNS[i], TURNS[i] * 0.4, TURNS[i]] }
                  : { opacity: 0, y: -24, rotate: TURNS[i] }
              }
              transition={
                active
                  ? {
                      opacity: { duration: 0.9, delay: 1.1 + i * 0.14 },
                      y: { type: "spring", stiffness: 120, damping: 9, delay: 1.1 + i * 0.14 },
                      rotate: { duration: 5 + i, repeat: Infinity, ease: "easeInOut", delay: 1.4 + i * 0.3 },
                    }
                  : { duration: 0.3 }
              }
            >
              {/* the little brass clip */}
              <span aria-hidden className="absolute -top-[7px] left-1/2 z-[1] h-[14px] w-[9px] -translate-x-1/2 rounded-[2px] bg-gradient-to-b from-[#f3e1b0] via-[#c5a66d] to-[#7d6033] shadow-[0_1px_2px_rgba(0,0,0,.35)]" />
              <span className="block bg-[#fbf9f4] p-[5px] pb-[18px] shadow-[0_18px_26px_-14px_rgba(40,30,20,.55),0_2px_5px_rgba(40,30,20,.18)] md:p-[7px] md:pb-[26px]">
                {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed URLs */}
                <img src={p.url} alt="" draggable={false} className="aspect-[4/5] w-[26vw] max-w-[9.5rem] object-cover md:w-[12vw] md:max-w-[11rem]" />
              </span>
            </motion.button>
          );
        })}
      </div>
      {/* room for the prints that hang below the line */}
      <div className="h-[clamp(10rem,40vw,16rem)] md:h-[clamp(12rem,18vw,17rem)]" />
      <In d={0.9}>
        <p className="font-serif text-[1.02rem] text-taupe italic">{t.galleryHint}</p>
      </In>
      <AnimatePresence>
        {open !== null && (
          <Lightbox key="box" photos={view.photos} index={open} turn={TURNS[open % TURNS.length]} t={t} onIndex={setOpen} onClose={() => setOpen(null)} />
        )}
      </AnimatePresence>
    </div>
  );
}

function Day({ view, t, lang, frame, n, icsUrl }: Ctx & { n: number; icsUrl: string }) {
  const d = dateParts(view.date, lang);
  return (
    <div className="flex w-full flex-col items-center text-[#f6ecd2]">
      <Heading n={n} title={t.chDay} lead={t.chDayLead} tone="dark" />
      {/* two linked rings, drawn by the threads, hold the date */}
      <div ref={frame} className="relative mt-5 flex aspect-square w-[min(80vw,21rem,40svh)] flex-col items-center justify-center text-center">
        <In d={0.25}>
          <p className="font-sans text-[0.62rem] font-medium tracking-[0.45em] text-[#ddcb9f] uppercase">{d.weekday}</p>
        </In>
        <In d={0.35}>
          <p className="font-serif text-[clamp(4.6rem,15svh,7rem)] leading-[0.95] font-light">{d.day}</p>
        </In>
        <In d={0.45}>
          <p className="mt-1 flex items-center gap-3 font-serif text-lg italic text-[#f2e8cf]/85">
            <span className="capitalize">{d.month}</span>
            <Star8 size={8} filled className="text-[#ddcb9f]" />
            <span>{d.year}</span>
          </p>
          <p className="mt-2 font-serif text-lg font-light">
            <span className="italic opacity-70">{t.at}</span> {formatTime(view.time, lang)}
          </p>
        </In>
      </div>
      {view.showCountdown && (
        <In d={0.6} className="mt-5 w-full max-w-md">
          <Countdown targetIso={view.targetIso} t={t} tone="dark" />
        </In>
      )}
      <In d={0.75} className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <a href={icsUrl} className={linkCls(true)}>
          {t.appleOutlook}
        </a>
        <a href={view.googleCalendarUrl} target="_blank" rel="noopener noreferrer" className={linkCls(true)}>
          {t.google}
        </a>
      </In>
    </div>
  );
}

function Ceremony({ view, t, lang, frame, n }: Ctx & { n: number }) {
  return (
    <div className="flex w-full flex-col items-center text-center">
      {/* a Moorish arch, drawn by the threads, around the ceremony */}
      <div ref={frame} className="relative w-[min(88vw,26rem)] px-[10%] sm:w-[min(80vw,31rem)] pt-[15%] pb-[clamp(1.4rem,4svh,2.4rem)]">
        <Heading n={n} title={t.chCeremony} tone="light" />
        <In d={0.3}>
          <p className="mt-[clamp(0.8rem,2.6svh,1.6rem)] font-serif text-[clamp(2.1rem,6svh,2.7rem)] leading-none font-light text-gold-deep italic">
            {formatTime(view.time, lang)}
          </p>
          <h3 className="mt-3 font-serif text-[1.6rem] leading-tight font-light text-ink sm:text-[1.85rem]">{view.venue.name}</h3>
          <p className="mx-auto mt-2 max-w-[17rem] font-serif text-base leading-snug text-ink-soft italic sm:text-lg">{view.venue.address}</p>
        </In>
        <In d={0.45}>
          <p className="mx-auto mt-[clamp(0.8rem,2.4svh,1.4rem)] max-w-[17rem] font-serif text-[0.98rem] leading-snug text-taupe italic">{t.chCeremonyLead}</p>
        </In>
      </div>
      <In d={0.6} className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
        <a href={view.venue.mapsUrl} target="_blank" rel="noopener noreferrer" className={`${linkCls(false)} border-accent bg-accent !text-paper hover:!bg-accent-soft`}>
          {t.directions}
        </a>
        <a href={view.venue.appleMapsUrl} target="_blank" rel="noopener noreferrer" className={linkCls(false)}>
          {t.appleMaps}
        </a>
      </In>
    </div>
  );
}

function Evening({ view, t, lang, frame, n }: Ctx & { n: number }) {
  const dress = (lang === "fr" && view.dressCode.fr) || view.dressCode.en;
  const r = view.restaurant;
  return (
    <div className="flex w-full flex-col items-center text-center text-[#f6ecd2]">
      {/* the night sky: the threads hang a crescent and stars here */}
      <div ref={frame} className="h-[clamp(6rem,17svh,9.5rem)] w-[min(90vw,30rem)]" />
      <Heading n={n} title={t.chEvening} lead={t.chEveningLead} tone="dark" />
      <In d={0.35} className="mt-7">
        {r ? (
          <>
            {r.time && <p className="font-serif text-[2.4rem] leading-none font-light text-[#ddcb9f] italic">{r.time}</p>}
            <h3 className="mt-3 font-serif text-[1.7rem] leading-tight font-light sm:text-[2rem]">{r.name}</h3>
            {r.address && <p className="mx-auto mt-2 max-w-xs font-serif text-base text-[#f2e8cf]/75 italic sm:text-lg">{r.address}</p>}
            {r.mapsUrl && (
              <a href={r.mapsUrl} target="_blank" rel="noopener noreferrer" className={`${linkCls(true)} mt-5 inline-block`}>
                {t.directions}
              </a>
            )}
          </>
        ) : (
          <>
            <p className="eyebrow-light">{t.dinner}</p>
            <p className="mx-auto mt-3 max-w-xs font-serif text-lg text-[#f2e8cf]/75 italic">{t.detailsToFollow}</p>
          </>
        )}
      </In>
      {dress && (
        <In d={0.55} className="mt-8">
          <div className="mx-auto mb-4 flex w-28 items-center gap-2 text-[#ddcb9f]/70">
            <span className="h-px flex-1 bg-current" />
            <Star8 size={9} />
            <span className="h-px flex-1 bg-current" />
          </div>
          <p className="eyebrow-light">{t.dressCode}</p>
          <p className="mx-auto mt-2 max-w-sm font-serif text-lg text-[#f2e8cf]/85 italic">{dress}</p>
        </In>
      )}
    </div>
  );
}

/** Where the threads draw the reply's symbol, inside the box above it. */
function sigilForm(s: Sigil, r: Rect): Formation {
  const cx = r.x + r.w / 2;
  const cy = r.y + r.h / 2;
  const box = (w: number, h: number): Rect => ({ x: cx - w / 2, y: cy - h / 2, w, h });
  switch (s.kind) {
    case "knot":
      return { kind: "knot", rect: box(Math.min(r.w, 168), Math.min(r.h, 88)) };
    case "coil":
      return { kind: "coil", rect: r, n: s.n };
    case "door":
      return { kind: "door", rect: r };
    case "tagine":
      return { kind: "tagine", rect: r };
    case "letter":
      return { kind: "letter", rect: box(r.w, r.h * 0.9) };
    case "seal":
      return { kind: "medallion", rect: box(r.h * 0.62, r.h * 0.62) };
  }
}

/* ── the stage ──────────────────────────────────────────────────────────── */

interface StageProps {
  view: InvitationView;
  t: Dict;
  lang: Lang;
  token: string;
  guest: PublicGuest;
  rsvp: PublicGuest["rsvp"];
  onSubmitted: (r: PublicGuest["rsvp"]) => void;
  /** Which scene to open on (the letter, when coming out of the envelope). */
  start: SceneId;
  /** Threads hidden while another layer (the seal, the last page) is up. */
  hush: boolean;
  /** Tells the page whether the scene is light or dark (for the controls). */
  onTone?: (tone: Tone) => void;
}

/**
 * The invitation as a sequence of scenes on one screen, no scrolling: the
 * guest moves on with the button, a swipe, the arrow keys or a flick of the
 * wheel, and the gold threads re-form around each scene as it arrives.
 */
export function Stage({ view, t, lang, token, guest, rsvp, onSubmitted, start, hush, onTone }: StageProps) {
  const reduce = !!useReducedMotion();
  const { play } = useSound();

  // the symbol the threads draw over the reply, step by step
  const [sigil, setSigil] = useState<Sigil>({ kind: "knot" });

  const scenes: Scene[] = [
    { id: "cover", tone: "light", title: `${view.partnerOneFirst} & ${view.partnerTwoFirst}`, form: (rect) => ({ kind: "medallion", rect }), ground: "ivory" },
    { id: "letter", tone: "light", title: t.chLetter, form: (rect) => ({ kind: "page", rect }), ground: "linen" },
    ...(view.photos.length
      ? [{ id: "moments", tone: "light", title: t.chMoments, form: (rect: Rect) => ({ kind: "garland", rect }), ground: "sand" } as Scene]
      : []),
    { id: "day", tone: "dark", title: t.chDay, form: (rect) => ({ kind: "rings", rect }), ground: "olive" },
    { id: "ceremony", tone: "light", title: t.chCeremony, form: (rect) => ({ kind: "arch", rect }), ground: "stone" },
    { id: "evening", tone: "dark", title: t.chEvening, form: (rect) => ({ kind: "night", rect }), ground: "night" },
    { id: "answer", tone: "light", title: t.chAnswer, form: (rect) => sigilForm(sigil, rect), ground: "ivory" },
    ...(view.guestbookEnabled
      ? [{ id: "guestbook", tone: "light", title: t.guestbook, form: (rect: Rect) => ({ kind: "page", rect }), ground: "linen" } as Scene]
      : []),
  ];
  const count = scenes.length;
  const [index, setIndex] = useState(() => Math.max(0, scenes.findIndex((s) => s.id === start)));
  const scene = scenes[index];
  const dark = scene.tone === "dark";

  useEffect(() => onTone?.(scene.tone), [onTone, scene.tone]);
  // coming out of the envelope, the first scene waits for the letter to clear
  const [first, setFirst] = useState(start === "letter");
  useEffect(() => {
    if (!first) return;
    const id = window.setTimeout(() => setFirst(false), 2600);
    return () => window.clearTimeout(id);
  }, [first]);

  const frames = useRef<(HTMLElement | null)[]>([]);
  const scrollers = useRef<(HTMLDivElement | null)[]>([]);
  const lastNav = useRef(0);

  // send the threads to the scene's frame, and keep them there
  const aim = useCallback(() => {
    const el = frames.current[index];
    if (!el) return;
    const b = el.getBoundingClientRect();
    const sc = scrollers.current[index];
    // measured as if the scene were scrolled to its top
    const rect = { x: b.left, y: b.top + (sc?.scrollTop ?? 0), w: b.width, h: b.height };
    threads.form(scene.form(rect));
    threads.shift(sc?.scrollTop ?? 0);
    threads.tone(scene.tone);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, lang, scene.id === "answer" ? JSON.stringify(sigil) : ""]);

  useLayoutEffect(() => {
    scrollers.current[index]?.scrollTo({ top: 0 });
    aim();
  }, [aim, index]);

  useEffect(() => {
    let id = 0;
    const re = () => {
      cancelAnimationFrame(id);
      id = requestAnimationFrame(aim);
    };
    window.addEventListener("resize", re);
    // fonts and images change the layout once they arrive
    void document.fonts?.ready.then(re);
    return () => {
      cancelAnimationFrame(id);
      window.removeEventListener("resize", re);
    };
  }, [aim]);

  useEffect(() => {
    threads.fade(hush ? 0 : 1, hush ? 0.5 : 1.2);
  }, [hush]);

  const go = useCallback(
    (to: number) => {
      const now = performance.now();
      if (to < 0 || to >= count || to === index || now - lastNav.current < 850) return;
      lastNav.current = now;
      play("whoosh");
      setFirst(false);
      setIndex(to);
    },
    [count, index, play],
  );

  // keys, wheel and swipes: never in the middle of typing
  useEffect(() => {
    const typing = (el: EventTarget | null) => el instanceof HTMLElement && !!el.closest("input, textarea, select, [contenteditable], [role=dialog]");
    const onKey = (e: KeyboardEvent) => {
      if (typing(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "ArrowRight" || e.key === "PageDown") go(index + 1);
      if (e.key === "ArrowLeft" || e.key === "PageUp") go(index - 1);
    };
    // one flick of the wheel or trackpad is one step, once the scene itself can't scroll further
    let acc = 0;
    let lastWheel = 0;
    let used = false;
    const onWheel = (e: WheelEvent) => {
      if (typing(e.target)) return;
      const now = performance.now();
      if (now - lastWheel > 260) {
        used = false;
        acc = 0;
      }
      lastWheel = now;
      const sc = scrollers.current[index];
      const dy = e.deltaY;
      if (sc && ((dy > 0 && sc.scrollTop + sc.clientHeight < sc.scrollHeight - 2) || (dy < 0 && sc.scrollTop > 2))) {
        acc = 0;
        return;
      }
      if (used) return;
      acc += dy;
      if (Math.abs(acc) > 40) {
        used = true;
        go(index + (acc > 0 ? 1 : -1));
      }
    };
    let sx = 0;
    let sy = 0;
    let st = 0;
    let from: EventTarget | null = null;
    const onStart = (e: TouchEvent) => {
      sx = e.touches[0].clientX;
      sy = e.touches[0].clientY;
      st = scrollers.current[index]?.scrollTop ?? 0;
      from = e.target;
    };
    const onEnd = (e: TouchEvent) => {
      if (typing(from)) return;
      const dx = e.changedTouches[0].clientX - sx;
      const dy = e.changedTouches[0].clientY - sy;
      const sc = scrollers.current[index];
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.4) go(index + (dx < 0 ? 1 : -1));
      else if (Math.abs(dy) > 70 && Math.abs(dy) > Math.abs(dx) * 1.4 && sc) {
        // only when the scene was already at its end before the swipe began
        const atEnd = st + sc.clientHeight >= sc.scrollHeight - 2;
        if (dy < 0 && atEnd) go(index + 1);
        if (dy > 0 && st <= 2) go(index - 1);
      }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("wheel", onWheel, { passive: true });
    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchend", onEnd, { passive: true });
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchend", onEnd);
    };
  }, [go, index]);

  const n = (id: SceneId) => scenes.findIndex((s) => s.id === id);
  const greeting = guest.greetingName;
  const ctx = (i: number): Ctx => ({ view, t, lang, frame: (el) => void (frames.current[i] = el) });

  const content = (s: Scene, i: number) => {
    const c = ctx(i);
    switch (s.id) {
      case "cover":
        return <Cover {...c} greeting={greeting} />;
      case "letter":
        return <LetterScene {...c} greeting={greeting} n={n("letter")} />;
      case "moments":
        return <Moments {...c} n={n("moments")} active={i === index} />;
      case "day":
        return <Day {...c} n={n("day")} icsUrl={`/invitation/${token}/calendar`} />;
      case "ceremony":
        return <Ceremony {...c} n={n("ceremony")} />;
      case "evening":
        return <Evening {...c} n={n("evening")} />;
      case "answer":
        return (
          <div className="flex w-full flex-col items-center">
            {/* the threads draw each step's symbol here */}
            <div ref={c.frame} className="mb-4 h-[5.5rem] w-[11rem] shrink-0 short:mb-2 short:h-[4.25rem] sm:mb-5 sm:h-[6.5rem] sm:w-[12rem]" />
            <In d={0.15} className="w-full max-w-xl">
              <RsvpSection
                token={token}
                guest={guest}
                rsvp={rsvp}
                open={view.rsvpOpen}
                deadline={view.rsvpDeadline}
                questions={view.questions}
                t={t}
                lang={lang}
                chapter={n("answer")}
                onSubmitted={onSubmitted}
                onSigil={setSigil}
              />
            </In>
          </div>
        );
      case "guestbook":
        return (
          <div ref={c.frame} className="w-full max-w-xl">
            <In d={0.2}>
              <Guestbook token={token} defaultName={greeting} entries={view.guestbook} showEntries={view.guestbookPublic} t={t} />
            </In>
          </div>
        );
    }
  };

  return (
    <div className="fixed inset-0 overflow-hidden" style={{ color: dark ? IVORY : undefined }}>
      <Scenery ground={scene.ground} still={reduce} />

      {scenes.map((s, i) => {
        const on = i === index;
        return (
          <motion.div
            key={s.id}
            ref={(el) => void (scrollers.current[i] = el)}
            className="absolute inset-0 overflow-x-hidden overflow-y-auto overscroll-contain [scrollbar-width:none]"
            initial="off"
            animate={on ? "on" : "off"}
            variants={{
              off: { opacity: 0, transition: { duration: 0.45 }, transitionEnd: { visibility: "hidden" } },
              on: {
                opacity: 1,
                visibility: "visible",
                transition: { duration: 0.6, delay: first ? 1.25 : 0.35, delayChildren: first ? 1 : 0 },
              },
            }}
            style={{ pointerEvents: on ? "auto" : "none" }}
            inert={!on}
            aria-hidden={!on}
            onScroll={on ? (e) => threads.shift(e.currentTarget.scrollTop) : undefined}
          >
            <div
              className={`flex min-h-full flex-col items-center px-5 pb-[calc(env(safe-area-inset-bottom)+8rem)] sm:px-8 sm:pb-[calc(env(safe-area-inset-bottom)+6.5rem)] ${
                // the reply's steps change height: anchored to the top, its symbol stays put
                s.id === "answer"
                  ? "justify-start pt-[max(4.5rem,calc(env(safe-area-inset-top)+3.5rem),9svh)] short:pt-[max(3.6rem,calc(env(safe-area-inset-top)+3rem))] short:pb-[calc(env(safe-area-inset-bottom)+7rem)]"
                  : "justify-center pt-[max(4.5rem,calc(env(safe-area-inset-top)+3.5rem))]"
              }`}
            >
              {content(s, i)}
            </div>
          </motion.div>
        );
      })}

      <Nav
        index={index}
        count={count}
        dark={dark}
        next={index < count - 1 ? scenes[index + 1].title : null}
        labels={scenes.map((s) => s.title)}
        t={t}
        onGo={go}
      />
    </div>
  );
}

/* ── the scenery behind each scene, cross-fading ───────────────────────── */

const GROUNDS: Record<string, string> = {
  ivory: "radial-gradient(90% 70% at 50% 38%, #fbf7ee 0%, var(--paper) 55%, #e9dfcc 100%)",
  linen: "radial-gradient(90% 70% at 50% 40%, #f8f2e6 0%, #efe5d3 60%, #e2d5bd 100%)",
  sand: "radial-gradient(100% 80% at 50% 30%, #f6eee0 0%, #eadcc4 60%, #dccbad 100%)",
  olive: "radial-gradient(110% 85% at 50% 42%, #3d5344 0%, #2c3d32 45%, #18221b 100%)",
  stone: "radial-gradient(90% 75% at 50% 35%, #fbf5ea 0%, #f1e4d0 55%, #e4cfb2 100%)",
  night: "radial-gradient(120% 90% at 70% 10%, #2b3a4a 0%, #1d2a2a 45%, #121a17 100%)",
};

function Scenery({ ground, still }: { ground: string; still: boolean }) {
  const darkGround = ground === "olive" || ground === "night";
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      {Object.entries(GROUNDS).map(([k, bg]) => (
        <motion.div
          key={k}
          className={`absolute inset-0 ${k === "olive" || k === "night" ? "plaster-dark" : "paper-grain"}`}
          style={{ background: bg }}
          initial={false}
          animate={{ opacity: k === ground ? 1 : 0 }}
          transition={{ duration: 1.4, ease: "easeInOut" }}
        />
      ))}
      <AnimatePresence>
        {darkGround && (
          <motion.div key="dust" className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 1.4 }}>
            <Particles density={ground === "night" ? 0.55 : 0.35} still={still} />
          </motion.div>
        )}
      </AnimatePresence>
      {/* a soft vignette, so the eye stays in the middle */}
      <div
        className="absolute inset-0"
        style={{ background: `radial-gradient(80% 70% at 50% 45%, transparent 55%, ${darkGround ? "rgba(6,10,8,.45)" : "rgba(120,96,60,.10)"} 100%)` }}
      />
    </div>
  );
}

/* ── moving on ──────────────────────────────────────────────────────────── */

function Nav({
  index,
  count,
  dark,
  next,
  labels,
  t,
  onGo,
}: {
  index: number;
  count: number;
  dark: boolean;
  next: string | null;
  labels: string[];
  t: Dict;
  onGo: (i: number) => void;
}) {
  const shell = dark ? "border-[#c5a66d]/30 bg-[#16201a]/55 text-[#f6ecd2]" : "border-line/80 bg-[#fbf8f1]/75 text-ink";
  return (
    <nav aria-label={t.storyNav} className="pointer-events-none fixed inset-x-0 bottom-0 z-[44] flex justify-center px-3 pb-[max(0.9rem,env(safe-area-inset-bottom))]">
      <div className="flex flex-col items-center gap-1.5">
      {/* on phones the progress sits above, so the next chapter's name has room */}
      <Dots className="pointer-events-auto flex sm:hidden" index={index} dark={dark} labels={labels} onGo={onGo} />
      <div className={`pointer-events-auto flex items-center gap-2 rounded-full border p-1.5 shadow-[0_12px_30px_-18px_rgba(30,22,14,.5)] backdrop-blur-md transition-colors duration-700 ${shell}`}>
        <button
          type="button"
          onClick={() => onGo(index - 1)}
          disabled={index === 0}
          aria-label={t.previous}
          className="flex h-10 w-10 items-center justify-center rounded-full text-lg transition-opacity disabled:opacity-25"
        >
          ‹
        </button>
        <Dots className="hidden px-1 sm:flex" index={index} dark={dark} labels={labels} onGo={onGo} />
        <AnimatePresence mode="popLayout" initial={false}>
          {next ? (
            <motion.button
              key={next}
              type="button"
              onClick={() => onGo(index + 1)}
              className={`flex h-10 items-center gap-2 rounded-full pr-4 pl-5 font-sans text-[0.6rem] font-medium tracking-[0.24em] whitespace-nowrap uppercase transition-colors duration-500 ${
                dark ? "bg-[#c5a66d]/90 text-[#16201a] hover:bg-[#ddcb9f]" : "bg-accent text-paper hover:bg-accent-soft"
              }`}
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              transition={{ duration: 0.4, ease: SILK }}
            >
              {next}
              <span aria-hidden className="text-sm">
                ›
              </span>
            </motion.button>
          ) : (
            <motion.span key="end" className="w-1" />
          )}
        </AnimatePresence>
      </div>
      </div>
    </nav>
  );
}

function Dots({ index, dark, labels, onGo, className }: { index: number; dark: boolean; labels: string[]; onGo: (i: number) => void; className: string }) {
  return (
    <ol className={`items-center gap-[7px] ${className}`}>
      {labels.map((l, i) => (
        <li key={i}>
          <button
            type="button"
            onClick={() => onGo(i)}
            aria-label={l}
            aria-current={i === index ? "step" : undefined}
            className="relative flex h-6 w-3 items-center justify-center"
          >
            <motion.span
              className="block rounded-full"
              animate={{
                width: i === index ? 9 : 5,
                height: i === index ? 9 : 5,
                backgroundColor: i === index ? "#c5a66d" : i < index ? (dark ? "#ddcb9f" : "#b8955a") : dark ? "rgba(242,232,207,.3)" : "rgba(68,53,47,.22)",
                rotate: i === index ? 45 : 0,
                borderRadius: i === index ? 2 : 999,
              }}
              transition={{ duration: 0.5, ease: SILK }}
            />
          </button>
        </li>
      ))}
    </ol>
  );
}
