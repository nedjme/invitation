"use client";

import { motion, useInView, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { useEffect, useRef } from "react";
import { DEFAULT_CLOSING_EN, DEFAULT_CLOSING_FR, DEFAULT_MESSAGE_EN, DEFAULT_MESSAGE_FR } from "@/lib/config";
import { fillTemplate, frenchSpacing, type Dict } from "@/lib/i18n";
import type { InvitationView } from "@/lib/invitation-view";
import { dateParts, formatDotted, formatLongDate, formatTime, toRoman } from "@/lib/time";
import type { Lang } from "@/lib/types";
import { useSound } from "../audio/sound";
import { AnimatedEmblem, Rosette, Tilt } from "../brand/animated-emblem";
import { Emblem } from "../brand/emblem";
import { Particles } from "../fx/particles";
import { SplitText } from "../fx/split-text";
import { Lattice, Star8, Zellige } from "../ornaments";
import { Countdown } from "./countdown";
import { Diamond, Reveal } from "./reveal";
import { TownHall } from "./town-hall";

const SILK = [0.22, 1, 0.36, 1] as const;
const OLIVE = "#2c3d32";

interface S {
  view: InvitationView;
  t: Dict;
  lang: Lang;
}

/** "Nedjm Eddine Farah" → ["Nedjm Eddine", "Farah"]. */
function splitName(full: string, first: string): [string, string] {
  const rest = full.trim().slice(first.length).trim();
  return [first, rest];
}

/** A fine double frame with a small eight-pointed star at each corner. */
function StarFrame({ children, className = "", delay = 0, play = true }: { children: React.ReactNode; className?: string; delay?: number; play?: boolean }) {
  const reduce = useReducedMotion();
  const line = (origin: string, horizontal: boolean, d: number) => ({
    initial: reduce ? false : horizontal ? { scaleX: 0 } : { scaleY: 0 },
    animate: play ? (horizontal ? { scaleX: 1 } : { scaleY: 1 }) : undefined,
    transition: { duration: 1.6, delay: delay + d, ease: SILK },
    style: { transformOrigin: origin },
  });
  const corner = (pos: string, d: number) => (
    <motion.span
      className={`absolute ${pos} p-1 text-gold`}
      initial={reduce ? false : { opacity: 0, rotate: -45, scale: 0.6 }}
      animate={play ? { opacity: 1, rotate: 0, scale: 1 } : undefined}
      transition={{ duration: 1.2, delay: delay + d, ease: SILK }}
    >
      <Star8 size={13} />
    </motion.span>
  );
  return (
    <div className={`relative ${className}`}>
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <motion.span className="absolute inset-x-3 top-0 h-px bg-gold/45" {...line("50% 50%", true, 0)} />
        <motion.span className="absolute inset-x-3 bottom-0 h-px bg-gold/45" {...line("50% 50%", true, 0.1)} />
        <motion.span className="absolute inset-y-3 left-0 w-px bg-gold/45" {...line("50% 50%", false, 0.2)} />
        <motion.span className="absolute inset-y-3 right-0 w-px bg-gold/45" {...line("50% 50%", false, 0.3)} />
        <motion.span className="absolute inset-[7px] border border-line/60" initial={reduce ? false : { opacity: 0 }} animate={play ? { opacity: 1 } : undefined} transition={{ duration: 1.6, delay: delay + 0.8 }} />
        {corner("-top-[11px] -left-[11px]", 0.5)}
        {corner("-top-[11px] -right-[11px]", 0.6)}
        {corner("-bottom-[11px] -left-[11px]", 0.7)}
        {corner("-bottom-[11px] -right-[11px]", 0.8)}
      </div>
      {children}
    </div>
  );
}

/**
 * An olive night band set into the ivory page. The edges dissolve into the
 * paper over a long eased gradient, so the page never cuts hard between them.
 */
function OliveBand({
  children,
  className = "",
  top = true,
  bottom = true,
}: {
  children: React.ReactNode;
  className?: string;
  top?: boolean;
  bottom?: boolean;
}) {
  const F = "9rem";
  // fade through a slightly warmer olive with alpha, so the paper's grain
  // shows through and the dusk never turns grey
  const a = (x: number) => `rgb(52 68 50 / ${x})`;
  const ease = [0, 0.06, 0.2, 0.42, 0.66, 0.86, 1];
  const fadeIn = ease.map((x, i) => `${i === ease.length - 1 ? OLIVE : a(x)} calc(${F} * ${(i / (ease.length - 1)).toFixed(3)})`);
  const fadeOut = [...ease].reverse().map((x, i) => `${i === 0 ? OLIVE : a(x)} calc(100% - ${F} * ${(1 - i / (ease.length - 1)).toFixed(3)})`);
  const stops = [...(top ? fadeIn : [`${OLIVE} 0`]), ...(bottom ? fadeOut : [`${OLIVE} 100%`])];
  const mask = `linear-gradient(to bottom, ${top ? `transparent, #000 ${F}` : "#000"}, ${bottom ? `#000 calc(100% - ${F}), transparent` : "#000"})`;
  return (
    <div
      className={`relative isolate overflow-hidden text-[#f2e8cf] ${className}`}
      style={{ background: `linear-gradient(to bottom, ${stops.join(", ")})`, paddingTop: top ? F : undefined, paddingBottom: bottom ? F : undefined }}
    >
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10" style={{ maskImage: mask, WebkitMaskImage: mask }}>
        <div className="plaster-dark h-full w-full" />
      </div>
      {children}
    </div>
  );
}

/* ── Hero ───────────────────────────────────────────────────────────────── */
export function Hero({ view, t, greeting, play }: S & { greeting: string; play: boolean }) {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : 90]);
  const patternY = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : -50]);
  const emblemY = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : -30]);
  const opacity = useTransform(scrollYProgress, [0, 0.8], [1, 0]);

  const fade = (delay: number) =>
    reduce
      ? { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { duration: 0.5 } }
      : {
          initial: { opacity: 0, y: 14, filter: "blur(5px)" },
          animate: play ? { opacity: 1, y: 0, filter: "blur(0px)" } : undefined,
          transition: { duration: 1.6, delay, ease: SILK },
        };

  const [first1, last1] = splitName(view.partnerOne, view.partnerOneFirst);
  const [first2, last2] = splitName(view.partnerTwo, view.partnerTwoFirst);

  const name = (first: string, last: string, delay: number) => (
    <span className="block">
      <span className="block text-[clamp(2.5rem,11vw,5rem)] leading-[1.02] tracking-[-0.01em]">
        <SplitText text={first} play={play} delay={delay} stagger={0.045} duration={1.2} />
      </span>
      {last && (
        <motion.span
          {...fade(delay + 0.6)}
          className="mt-3 block pl-[0.48em] font-sans text-[0.64rem] font-medium tracking-[0.48em] text-gold-deep uppercase sm:text-[0.72rem]"
        >
          {last}
        </motion.span>
      )}
    </span>
  );

  return (
    <section ref={ref} className="relative flex min-h-[100svh] flex-col items-center justify-center overflow-hidden px-5 pt-24 pb-28 text-center">
      {/* a zellige ground at the edges, drifting slower than the page */}
      <motion.div
        aria-hidden
        style={{
          y: patternY,
          maskImage: "radial-gradient(70% 60% at 50% 45%, transparent 40%, #000 100%)",
          WebkitMaskImage: "radial-gradient(70% 60% at 50% 45%, transparent 40%, #000 100%)",
        }}
        className="pointer-events-none absolute -inset-y-16 inset-x-0 text-accent"
      >
        <Zellige opacity={0.06} size={58} />
      </motion.div>

      <motion.div style={{ y, opacity }} className="relative w-[min(90vw,40rem)]">
        <StarFrame play={play} delay={0.3} className="px-5 pt-12 pb-14 sm:px-14 sm:pt-14 sm:pb-16">
          <motion.p {...fade(0.5)} className="eyebrow">
            {t.envelopeFor} {greeting}
          </motion.p>

          <motion.div style={{ y: emblemY }} className="mt-8 flex justify-center">
            <motion.div
              initial={reduce ? false : { opacity: 0, scale: 0.85, filter: "blur(6px)" }}
              animate={play ? { opacity: 1, scale: 1, filter: "blur(0px)" } : undefined}
              transition={{ duration: 1.8, delay: 0.4, ease: SILK }}
            >
              <Tilt max={12}>
                <Emblem size={124} className="drop-shadow-[0_14px_18px_rgba(68,53,47,.18)]" />
              </Tilt>
            </motion.div>
          </motion.div>

          <motion.p {...fade(0.9)} className="mx-auto mt-8 max-w-xs font-serif text-[1.08rem] leading-snug text-ink-soft italic sm:text-xl">
            {t.withLove}
          </motion.p>

          <h1 className="mt-6 font-serif font-light text-ink">
            {name(first1, last1, 1.0)}
            <motion.span {...fade(1.5)} className="my-4 block font-serif text-[clamp(2rem,8vw,3rem)] leading-none font-light text-terracotta italic">
              &amp;
            </motion.span>
            {name(first2, last2, 1.6)}
          </h1>
        </StarFrame>

        <motion.div {...fade(2.4)} className="mt-10 flex flex-col items-center gap-4">
          <p className="eyebrow">{t.areMarrying}</p>
          <p className="font-serif text-[1.35rem] font-light tracking-[0.12em] text-ink">{formatDotted(view.date)}</p>
          <p className="font-serif text-lg text-ink-soft italic">{view.venue.name.replace(/^Mairie de /, "")} · France</p>
        </motion.div>
      </motion.div>

      <motion.a
        href="#letter"
        className="absolute bottom-7 left-1/2 flex -translate-x-1/2 flex-col items-center gap-3"
        initial={{ opacity: 0 }}
        animate={play ? { opacity: 1 } : undefined}
        transition={{ delay: 3.4, duration: 1.2 }}
        aria-label={t.scroll}
      >
        <span className="eyebrow text-[0.55rem] opacity-70">{t.scroll}</span>
        <span className="relative block h-10 w-px overflow-hidden bg-line">
          <motion.span
            className="absolute inset-x-0 top-0 h-4 bg-gold"
            animate={reduce ? undefined : { y: ["-100%", "260%"] }}
            transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }}
          />
        </span>
      </motion.a>
    </section>
  );
}

/* ── The letter: layered sheets, signed with the emblem ─────────────────── */
export function Letter({ view, t, lang, greeting }: S & { greeting: string }) {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const backY = useTransform(scrollYProgress, [0, 1], [reduce ? 0 : 60, reduce ? 0 : -60]);
  const midY = useTransform(scrollYProgress, [0, 1], [reduce ? 0 : 30, reduce ? 0 : -30]);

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
    <section ref={ref} id="letter" className="relative px-5 py-24 sm:py-36">
      <Reveal className="relative mx-auto max-w-2xl">
        {/* the sheets beneath, each drifting at its own depth */}
        <motion.div
          aria-hidden
          style={{ y: backY, rotate: -2.4 }}
          className="paper-grain absolute inset-0 bg-[#e6ddcc] shadow-[0_30px_60px_-40px_rgba(68,53,47,.45)]"
        />
        <motion.div aria-hidden style={{ y: midY, rotate: 1.4 }} className="paper-grain absolute inset-0 bg-paper-deep" />

        <Tilt max={2.5}>
          <article className="paper-grain relative bg-paper px-7 py-16 shadow-[0_40px_80px_-50px_rgba(68,53,47,.55)] sm:px-16 sm:py-20">
            <div className="pointer-events-none absolute inset-[7px] border border-line" />
            <div className="pointer-events-none absolute inset-[11px] border border-line/50" />
            <span className="absolute top-[7px] left-1/2 -translate-x-1/2 -translate-y-1/2 bg-paper px-2 text-gold">
              <Star8 size={15} />
            </span>

            <p className="eyebrow text-center text-[0.58rem] sm:text-[0.62rem]">
              {view.partnerOne} <span className="text-terracotta">&amp;</span> {view.partnerTwo}
            </p>

            <p className="mt-10 font-serif text-[2.3rem] leading-none font-light text-accent italic sm:text-[2.8rem]">
              {t.dear ? `${t.dear} ` : ""}
              {greeting},
            </p>

            <div className="mt-9 space-y-6 font-serif text-[1.2rem] leading-[1.75] text-ink-soft sm:text-[1.32rem]">
              {paragraphs.map((p, i) => (
                <Reveal key={i} delay={i * 0.08}>
                  <p
                    className={
                      i === 0
                        ? "first-letter:float-left first-letter:mt-1 first-letter:mr-3 first-letter:font-serif first-letter:text-[4.2rem] first-letter:leading-[0.8] first-letter:font-normal first-letter:text-accent"
                        : ""
                    }
                  >
                    {p}
                  </p>
                </Reveal>
              ))}
            </div>

            {/* the signature: the emblem pressed into the paper */}
            <Reveal delay={0.2} className="mt-14 flex flex-col items-center text-center">
              <p className="font-serif text-base text-taupe italic">{t.signature}</p>
              <p className="mt-2 font-serif text-[1.8rem] leading-tight font-light text-ink italic sm:text-[2.1rem]">
                {view.partnerOneFirst} <span className="text-terracotta">&amp;</span> {view.partnerTwoFirst}
              </p>
              <Emblem size={84} variant="embossed" className="mt-6 opacity-90" />
            </Reveal>
          </article>
        </Tilt>
      </Reveal>
    </section>
  );
}

/* ── Date: the emblem opens into a pattern that resolves into the date ──── */
export function DateSection({ view, t, lang, icsUrl }: S & { icsUrl: string }) {
  const d = dateParts(view.date, lang);
  const box = useRef<HTMLDivElement>(null);
  const inView = useInView(box, { once: true, margin: "0px 0px -25% 0px" });
  const reduce = useReducedMotion();
  const { play } = useSound();
  const go = inView && !reduce;

  useEffect(() => {
    if (go) play("lines");
  }, [go, play]);

  const late = (delay: number) =>
    reduce
      ? {}
      : {
          initial: { opacity: 0, filter: "blur(8px)", scale: 0.96 },
          animate: inView ? { opacity: 1, filter: "blur(0px)", scale: 1 } : undefined,
          transition: { duration: 1.4, delay, ease: SILK },
        };

  return (
    <section className="relative overflow-hidden pt-24 text-center sm:pt-32">
      <Reveal className="px-6">
        <p className="eyebrow">{t.theDate}</p>
      </Reveal>

      <div ref={box} className="relative mx-auto mt-4 aspect-square w-[min(94vw,34rem)]">
        {/* the pattern grows out of the emblem, then settles back into the paper */}
        <motion.div
          className="absolute inset-0"
          initial={reduce ? { opacity: 0.22 } : { opacity: 0, scale: 0.3, rotate: -22.5 }}
          animate={go ? { opacity: [0, 0.9, 0.9, 0.22], scale: 1, rotate: 0 } : undefined}
          transition={{ duration: 4.2, times: [0, 0.12, 0.55, 1], ease: SILK }}
        >
          <Rosette play={inView} className="h-full w-full" stroke="#a8843f" speed={0.75} />
        </motion.div>
        <div
          aria-hidden
          className="absolute inset-[18%] rounded-full"
          style={{ background: "radial-gradient(circle, var(--paper) 38%, color-mix(in srgb, var(--paper) 0%, transparent) 70%)" }}
        />
        {!reduce && (
          <motion.div
            aria-hidden
            className="absolute inset-0 flex items-center justify-center"
            initial={{ opacity: 1, scale: 1 }}
            animate={inView ? { opacity: 0, scale: 2.6, filter: "blur(6px)" } : undefined}
            transition={{ duration: 1.5, delay: 0.25, ease: [0.65, 0, 0.35, 1] }}
          >
            <Emblem size={104} />
          </motion.div>
        )}

        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <motion.p {...late(1.5)} className="font-sans text-[0.7rem] font-medium tracking-[0.5em] text-ink-soft uppercase">
            {d.weekday}
          </motion.p>
          <motion.p {...late(1.8)} className="mt-2 font-serif text-[clamp(6rem,30vw,10.5rem)] leading-[0.9] font-light text-accent">
            {d.day}
          </motion.p>
          <motion.p {...late(2.2)} className="mt-3 flex items-center gap-4 font-serif text-xl text-ink-soft italic sm:text-2xl">
            <span className="capitalize">{d.month}</span>
            <Star8 size={9} filled className="text-gold" />
            <span>{d.year}</span>
          </motion.p>
          <motion.p {...late(2.6)} className="mt-5 font-serif text-xl font-light text-ink">
            <span className="text-ink-soft italic">{t.at}</span> {formatTime(view.time, lang)}
          </motion.p>
        </div>
      </div>

      <Reveal delay={0.1} className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-3 px-6 pb-20 sm:pb-24">
        <span className="eyebrow text-[0.6rem] text-taupe">{t.addToCalendar}</span>
        <a href={icsUrl} className="font-serif text-lg text-accent italic underline decoration-line underline-offset-6 hover:decoration-accent">
          {t.appleOutlook}
        </a>
        <a
          href={view.googleCalendarUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="font-serif text-lg text-accent italic underline decoration-line underline-offset-6 hover:decoration-accent"
        >
          {t.google}
        </a>
      </Reveal>

      {view.showCountdown && (
        <OliveBand>
          <div className="relative px-4 py-10 sm:py-14">
            <Particles density={0.3} still={!!reduce} />
            <div aria-hidden className="pointer-events-none absolute top-1/2 left-1/2 h-[46rem] w-[46rem] -translate-x-1/2 -translate-y-1/2 opacity-[0.07]">
              <div className="slow-spin h-full w-full">
                <Rosette play className="h-full w-full" stroke="#c5a66d" speed={0} />
              </div>
            </div>
            <Reveal className="relative mx-auto max-w-lg">
              <p className="mb-9 font-serif text-[1.65rem] leading-none font-light text-[#ddcb9f] italic">{t.countdownTitle}</p>
              <Countdown targetIso={view.targetIso} t={t} tone="dark" />
            </Reveal>
          </div>
        </OliveBand>
      )}
    </section>
  );
}

/* ── Programme of the day ───────────────────────────────────────────────── */
export function Programme({ view, t, lang }: S) {
  const items = [
    {
      time: formatTime(view.time, lang),
      title: t.ceremony,
      body: t.ceremonyDesc,
      place: view.venue.name,
    },
    {
      time: view.restaurant?.time || t.evening,
      title: t.dinner,
      body: t.dinnerDesc,
      place: view.restaurant?.name ?? t.detailsToFollow,
      pending: !view.restaurant,
    },
  ];
  return (
    <section className="px-6 py-24 sm:py-32">
      <Reveal className="text-center">
        <p className="eyebrow">{t.programme}</p>
      </Reveal>
      <div className="relative mx-auto mt-14 max-w-md">
        <motion.span
          className="absolute top-2 bottom-2 left-[5.25rem] w-px origin-top bg-line sm:left-1/2"
          initial={{ scaleY: 0 }}
          whileInView={{ scaleY: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 2, ease: SILK }}
        />
        <ol className="space-y-16">
          {items.map((it, i) => (
            <Reveal key={i} delay={0.2 + i * 0.25}>
              <li className="relative grid grid-cols-[5.25rem_1fr] items-start sm:grid-cols-2 sm:gap-12">
                <span className="pr-6 text-right font-serif text-xl font-light text-gold-deep italic sm:pr-0">{it.time}</span>
                <span className="absolute top-[0.45rem] left-[5.25rem] -translate-x-1/2 bg-paper py-1 text-gold sm:left-1/2">
                  <Star8 size={14} />
                </span>
                <div className="pl-7 sm:pl-0">
                  <p className="font-serif text-2xl text-ink">{it.title}</p>
                  <p className="mt-1 font-serif text-base text-ink-soft italic">{it.body}</p>
                  <p
                    className={
                      it.pending
                        ? "mt-2 font-serif text-base text-taupe italic"
                        : "mt-2 font-sans text-[0.66rem] font-medium tracking-[0.22em] text-accent uppercase"
                    }
                  >
                    {it.place}
                  </p>
                </div>
              </li>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* ── Venue ──────────────────────────────────────────────────────────────── */
export function Venue({ view, t }: S) {
  return (
    <section className="px-6 py-24 text-center sm:py-32">
      <Reveal>
        <Lattice className="mb-10" />
        <p className="eyebrow">{t.location}</p>
      </Reveal>
      <TownHall className="mx-auto mt-10 w-full max-w-sm" />
      <Reveal delay={0.2}>
        <h3 className="mt-8 font-serif text-[2.3rem] leading-tight font-light text-ink sm:text-5xl">{view.venue.name}</h3>
        <p className="mx-auto mt-3 max-w-xs font-serif text-lg text-ink-soft italic">{view.venue.address}</p>
        <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
          <a
            href={view.venue.mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="border border-accent bg-accent px-8 py-3.5 font-sans text-[0.66rem] font-medium tracking-[0.3em] text-paper uppercase transition-colors duration-500 hover:bg-accent-soft"
          >
            {t.directions}
          </a>
          <a
            href={view.venue.appleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="border border-line px-8 py-3.5 font-sans text-[0.66rem] font-medium tracking-[0.3em] text-ink uppercase transition-colors duration-500 hover:border-accent hover:text-accent"
          >
            {t.appleMaps}
          </a>
        </div>
      </Reveal>
    </section>
  );
}

/* ── Evening & dress code ───────────────────────────────────────────────── */
export function Evening({ view, t, lang }: S) {
  const dress = (lang === "fr" && view.dressCode.fr) || view.dressCode.en;
  if (!view.restaurant && !dress) return null;
  const r = view.restaurant;
  return (
    <section className="paper-grain relative bg-paper-deep/70 px-6 py-24 text-center sm:py-32">
      {r && (
        <Reveal>
          <p className="eyebrow">{t.dinnerTitle}</p>
          <h3 className="mt-6 font-serif text-[2.3rem] leading-tight font-light text-ink sm:text-5xl">{r.name}</h3>
          {r.time && <p className="mt-3 font-serif text-xl text-gold-deep italic">{r.time}</p>}
          {r.address && <p className="mx-auto mt-3 max-w-xs font-serif text-lg text-ink-soft italic">{r.address}</p>}
          {r.mapsUrl && (
            <a
              href={r.mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-8 inline-block border border-line px-8 py-3.5 font-sans text-[0.66rem] font-medium tracking-[0.3em] text-ink uppercase transition-colors duration-500 hover:border-accent hover:text-accent"
            >
              {t.directions}
            </a>
          )}
        </Reveal>
      )}
      {dress && (
        <Reveal delay={0.1} className={r ? "mt-20" : ""}>
          <Diamond className="mx-auto mb-10 w-40" />
          <p className="eyebrow">{t.dressCode}</p>
          <p className="mx-auto mt-4 max-w-md font-serif text-xl text-ink-soft italic">{dress}</p>
        </Reveal>
      )}
    </section>
  );
}

/* ── Closing: back into the olive night, signed with the emblem ───────── */
export function Closing({ view, t, lang }: S) {
  const ref = useRef<HTMLElement>(null);
  const inView = useInView(ref, { once: true, margin: "0px 0px -20% 0px" });
  const reduce = useReducedMotion();
  const msg =
    (lang === "fr" ? view.closing.fr : view.closing.en) ||
    (lang === "fr" ? DEFAULT_CLOSING_FR : DEFAULT_CLOSING_EN);
  const [y, m, d] = view.date.split("-").map(Number);
  return (
    <footer ref={ref} className="relative text-center">
      <OliveBand bottom={false} className="px-6 pb-24">
        <Particles density={0.45} still={!!reduce} />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 text-[#c5a66d]"
          style={{
            maskImage: "radial-gradient(60% 50% at 50% 30%, #000, transparent 75%)",
            WebkitMaskImage: "radial-gradient(60% 50% at 50% 30%, #000, transparent 75%)",
          }}
        >
          <Zellige opacity={0.07} size={52} />
        </div>
        <div className="relative mx-auto w-[150px]">
          <Tilt max={10}>
            <AnimatedEmblem play={inView} size={150} />
          </Tilt>
        </div>
        <Reveal delay={0.4} className="relative">
          <p className="mx-auto mt-10 max-w-md font-serif text-[1.35rem] leading-relaxed font-light text-[#f2e8cf]/85 italic">{msg}</p>
        </Reveal>
        <Reveal delay={0.6} className="relative">
          <p className="mt-10 font-serif text-[2rem] leading-tight font-light italic sm:text-[2.4rem]">
            {view.partnerOneFirst} <span className="text-[#d9a77f]">&amp;</span> {view.partnerTwoFirst}
          </p>
          <p className="eyebrow-light mt-6">
            {toRoman(d)} · {toRoman(m)} · {toRoman(y)}
          </p>
        </Reveal>
      </OliveBand>
    </footer>
  );
}
