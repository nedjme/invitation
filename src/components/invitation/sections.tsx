"use client";

import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { useRef } from "react";
import { DEFAULT_CLOSING_EN, DEFAULT_CLOSING_FR, DEFAULT_MESSAGE_EN, DEFAULT_MESSAGE_FR } from "@/lib/config";
import { fillTemplate, frenchSpacing, type Dict } from "@/lib/i18n";
import type { InvitationView } from "@/lib/invitation-view";
import { dateParts, formatDotted, formatLongDate, formatTime, toRoman } from "@/lib/time";
import type { Lang } from "@/lib/types";
import { Monogram } from "../monogram";
import { ArchFrame, Lattice, OliveSprig, Star8, Zellige } from "../ornaments";
import { Countdown } from "./countdown";
import { Diamond, Reveal } from "./reveal";
import { TownHall } from "./town-hall";

const SILK = [0.22, 1, 0.36, 1] as const;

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

/* ── Hero ───────────────────────────────────────────────────────────────── */
export function Hero({ view, t }: S) {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : 70]);
  const patternY = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : -40]);
  const opacity = useTransform(scrollYProgress, [0, 0.8], [1, 0]);

  // With reduced motion the names simply appear, without the slow stagger.
  const fade = (delay: number) =>
    reduce
      ? { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { duration: 0.5 } }
      : {
          initial: { opacity: 0, y: 14, filter: "blur(5px)" },
          animate: { opacity: 1, y: 0, filter: "blur(0px)" },
          transition: { duration: 1.8, delay, ease: SILK },
        };

  const [first1, last1] = splitName(view.partnerOne, view.partnerOneFirst);
  const [first2, last2] = splitName(view.partnerTwo, view.partnerTwoFirst);

  const name = (first: string, last: string, delay: number) => (
    <motion.span {...fade(delay)} className="block">
      <span className="block text-[clamp(2.35rem,10.4vw,4rem)] leading-[1.02] tracking-[-0.005em]">{first}</span>
      {last && (
        <span className="mt-3 block pl-[0.48em] font-sans text-[0.66rem] font-medium tracking-[0.48em] text-gold-deep uppercase sm:text-[0.72rem]">
          {last}
        </span>
      )}
    </motion.span>
  );

  return (
    <section
      ref={ref}
      className="relative flex min-h-[100svh] flex-col items-center justify-center overflow-hidden px-4 pt-20 pb-28 text-center"
    >
      {/* a zellige ground, only at the edges, drifting slower than the page */}
      <motion.div
        aria-hidden
        style={{
          y: patternY,
          maskImage: "radial-gradient(70% 60% at 50% 45%, transparent 35%, #000 100%)",
          WebkitMaskImage: "radial-gradient(70% 60% at 50% 45%, transparent 35%, #000 100%)",
        }}
        className="pointer-events-none absolute -inset-y-16 inset-x-0 text-accent"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 3, delay: 0.2 }}
      >
        <Zellige opacity={0.075} size={58} />
      </motion.div>

      <motion.div style={{ y, opacity }} className="relative w-[min(92vw,36rem)]">
        <ArchFrame
          delay={0.1}
          fill="var(--beige)"
          crown={
            <motion.p {...fade(1.1)} className="px-[20%] font-serif text-[1.08rem] leading-snug italic text-ink-soft sm:text-xl">
              {t.withLove}
            </motion.p>
          }
        >
          <h1 className="pt-5 pb-12 font-serif font-light text-ink">
            {name(first1, last1, 1.5)}
            <motion.span
              {...fade(1.9)}
              className="my-5 block font-serif text-[clamp(2rem,8vw,2.9rem)] leading-none font-light text-terracotta italic"
            >
              &amp;
            </motion.span>
            {name(first2, last2, 2.2)}
          </h1>
        </ArchFrame>

        <motion.div {...fade(2.7)} className="mt-9 flex flex-col items-center gap-4">
          <p className="eyebrow">{t.areMarrying}</p>
          <p className="font-serif text-[1.35rem] font-light tracking-[0.12em] text-ink">{formatDotted(view.date)}</p>
          <p className="font-serif text-lg italic text-ink-soft">{view.venue.name.replace(/^Mairie de /, "")} · France</p>
        </motion.div>
      </motion.div>

      <motion.a
        href="#letter"
        className="absolute bottom-7 left-1/2 flex -translate-x-1/2 flex-col items-center gap-3"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 3.6, duration: 1.2 }}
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

/* ── The letter ─────────────────────────────────────────────────────────── */
export function Letter({ view, t, lang, greeting }: S & { greeting: string }) {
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
    <section id="letter" className="px-5 py-24 sm:py-36">
      <Reveal className="mx-auto max-w-2xl">
        <article className="paper-grain relative bg-paper px-7 py-16 shadow-[0_40px_80px_-50px_rgba(68,53,47,.5)] sm:px-16 sm:py-20">
          <div className="pointer-events-none absolute inset-[7px] border border-line" />
          <div className="pointer-events-none absolute inset-[11px] border border-line/50" />
          <span className="absolute top-[7px] left-1/2 -translate-x-1/2 -translate-y-1/2 bg-paper px-2 text-gold">
            <Star8 size={15} />
          </span>

          <p className="font-serif text-[2.3rem] leading-none font-light text-accent italic sm:text-[2.8rem]">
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

          <Reveal delay={0.2} className="mt-12 text-right">
            <p className="font-serif text-base italic text-taupe">{t.signature}</p>
            <p className="mt-2 font-serif text-[1.8rem] leading-tight font-light text-ink italic sm:text-[2.1rem]">
              {view.partnerOneFirst} <span className="text-terracotta">&amp;</span> {view.partnerTwoFirst}
            </p>
          </Reveal>
        </article>
      </Reveal>
    </section>
  );
}

/* ── Photographs (only when the couple has added some) ─────────────────── */
export function Gallery({ view, t }: S) {
  const reduce = useReducedMotion();
  if (view.photos.length === 0) return null;
  const single = view.photos.length === 1;
  return (
    <section className="py-24 sm:py-32">
      <Reveal className="px-6 text-center">
        <p className="eyebrow">{t.gallery}</p>
        <h2 className="mt-4 font-serif text-[2.1rem] leading-tight font-light text-ink sm:text-5xl">{t.galleryTitle}</h2>
      </Reveal>
      <ul
        className={`mt-14 flex snap-x snap-mandatory gap-5 overflow-x-auto px-[15vw] pb-4 [scrollbar-width:none] sm:flex-wrap sm:justify-center sm:gap-8 sm:overflow-visible sm:px-8 ${
          single ? "justify-center" : ""
        }`}
      >
        {view.photos.map((p, i) => (
          <motion.li
            key={p.url}
            className="w-[70vw] shrink-0 snap-center sm:w-[15rem]"
            initial={reduce ? false : { opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "0px 0px -10% 0px" }}
            transition={{ duration: 1.4, delay: (i % 3) * 0.15, ease: SILK }}
          >
            <figure className="rounded-t-full border border-line p-2">
              <div className="aspect-[3/4] overflow-hidden rounded-t-full bg-paper-deep">
                {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed URLs */}
                <motion.img
                  src={p.url}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover"
                  initial={reduce ? false : { scale: 1.08 }}
                  whileInView={{ scale: 1 }}
                  viewport={{ once: true }}
                  transition={{ duration: 2.4, ease: SILK }}
                />
              </div>
            </figure>
          </motion.li>
        ))}
      </ul>
    </section>
  );
}

/* ── Date & countdown ───────────────────────────────────────────────────── */
export function DateSection({ view, t, lang, icsUrl }: S & { icsUrl: string }) {
  const d = dateParts(view.date, lang);
  return (
    <section className="pt-24 text-center sm:pt-32">
      <div className="px-6">
        <Reveal>
          <p className="eyebrow">{t.theDate}</p>
          <p className="mt-8 font-sans text-[0.74rem] font-medium tracking-[0.5em] text-ink-soft uppercase">{d.weekday}</p>
        </Reveal>

        <Reveal delay={0.1} className="mx-auto mt-6 grid max-w-xl grid-cols-[1fr_auto_1fr] items-center">
          <span className="border-y border-line py-3 font-serif text-xl text-ink-soft capitalize italic sm:text-2xl">{d.month}</span>
          <span className="px-6 font-serif text-[clamp(6rem,30vw,11rem)] leading-[0.9] font-light text-accent sm:px-10">{d.day}</span>
          <span className="border-y border-line py-3 font-serif text-xl text-ink-soft italic sm:text-2xl">{d.year}</span>
        </Reveal>

        <Reveal delay={0.2}>
          <p className="mt-6 font-serif text-2xl font-light text-ink">
            <span className="text-ink-soft italic">{t.at}</span> {formatTime(view.time, lang)}
          </p>
        </Reveal>
      </div>

      {view.showCountdown && (
        <div className="paper-grain relative mt-20 bg-paper-deep/80 px-4 py-14 sm:py-16">
          <Lattice className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2" width={240} />
          <Reveal className="mx-auto max-w-lg">
            <p className="mb-8 font-serif text-[1.65rem] leading-none font-light text-gold-deep italic">{t.countdownTitle}</p>
            <Countdown targetIso={view.targetIso} t={t} />
          </Reveal>
          <Lattice className="absolute bottom-0 left-1/2 -translate-x-1/2 translate-y-1/2" width={240} />
        </div>
      )}

      <Reveal delay={0.1} className="mt-14 flex flex-wrap items-center justify-center gap-x-6 gap-y-3 px-6 pb-24 sm:pb-32">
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

/* ── Closing ────────────────────────────────────────────────────────────── */
export function Closing({ view, t, lang }: S) {
  const msg =
    (lang === "fr" ? view.closing.fr : view.closing.en) ||
    (lang === "fr" ? DEFAULT_CLOSING_FR : DEFAULT_CLOSING_EN);
  const [y, m, d] = view.date.split("-").map(Number);
  return (
    <footer className="plaster-dark relative overflow-hidden bg-accent px-6 pt-24 pb-20 text-center text-paper">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 text-[#c5a66d]"
        style={{
          maskImage: "linear-gradient(to bottom, #000, transparent 55%)",
          WebkitMaskImage: "linear-gradient(to bottom, #000, transparent 55%)",
        }}
      >
        <Zellige opacity={0.1} size={52} />
      </div>
      <Reveal className="relative">
        <Monogram size={124} animated tone="light" className="mx-auto" />
      </Reveal>
      <Reveal delay={0.2} className="relative">
        <p className="mx-auto mt-10 max-w-md font-serif text-[1.35rem] leading-relaxed font-light text-paper/85 italic">{msg}</p>
      </Reveal>
      <Reveal delay={0.35} className="relative">
        <OliveSprig tone="light" className="mx-auto mt-10 w-40" />
        <p className="mt-6 font-serif text-[2rem] leading-tight font-light italic sm:text-[2.4rem]">
          {view.partnerOneFirst} <span className="text-[#ddcb9f]">&amp;</span> {view.partnerTwoFirst}
        </p>
        <p className="eyebrow-light mt-6">
          {toRoman(d)} · {toRoman(m)} · {toRoman(y)}
        </p>
      </Reveal>
    </footer>
  );
}
