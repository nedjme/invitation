"use client";

import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { useRef } from "react";
import { DEFAULT_CLOSING_EN, DEFAULT_CLOSING_FR, DEFAULT_MESSAGE_EN, DEFAULT_MESSAGE_FR } from "@/lib/config";
import { fillTemplate, frenchSpacing, type Dict } from "@/lib/i18n";
import type { InvitationView } from "@/lib/invitation-view";
import { dateParts, formatDotted, formatLongDate, formatTime, toRoman } from "@/lib/time";
import type { Lang } from "@/lib/types";
import { Monogram } from "../monogram";
import { Countdown } from "./countdown";
import { GoldMotes } from "./final-page";
import { Diamond, Reveal } from "./reveal";
import { TownHall } from "./town-hall";

const SILK = [0.22, 1, 0.36, 1] as const;

interface S {
  view: InvitationView;
  t: Dict;
  lang: Lang;
}

/* ── Hero ───────────────────────────────────────────────────────────────── */
export function Hero({ view, t }: S) {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : 90]);
  const opacity = useTransform(scrollYProgress, [0, 0.75], [1, 0]);

  const fade = (delay: number) => ({
    initial: { opacity: 0, y: 16, filter: "blur(6px)" },
    animate: { opacity: 1, y: 0, filter: "blur(0px)" },
    transition: { duration: 1.5, delay, ease: SILK },
  });

  return (
    <section
      ref={ref}
      className="relative flex min-h-[100svh] flex-col items-center justify-center overflow-hidden px-6 pt-20 pb-28 text-center"
      style={{
        backgroundImage:
          "radial-gradient(90% 55% at 50% 30%, color-mix(in srgb, var(--champagne) 50%, transparent), transparent 70%)",
      }}
    >
      <motion.div style={{ y, opacity }} className="flex flex-col items-center">
        <Monogram size={112} animated withDate={formatDotted(view.date)} delay={0.2} />

        <motion.p {...fade(1.3)} className="mt-10 font-script text-[1.9rem] leading-none text-gold-deep sm:text-[2.3rem]">
          {t.withLove}
        </motion.p>

        <h1 className="mt-8 font-serif font-light text-ink">
          <motion.span {...fade(1.7)} className="block text-[clamp(2.4rem,10.5vw,5.4rem)] leading-[1.02] tracking-[-0.01em]">
            {view.partnerOne}
          </motion.span>
          <motion.span
            {...fade(2.0)}
            className="my-1 block font-serif text-[clamp(2.2rem,9vw,3.8rem)] leading-[1.2] font-light text-gold italic"
          >
            &amp;
          </motion.span>
          <motion.span {...fade(2.3)} className="block text-[clamp(2.4rem,10.5vw,5.4rem)] leading-[1.02] tracking-[-0.01em]">
            {view.partnerTwo}
          </motion.span>
        </h1>

        <motion.div {...fade(2.7)} className="mt-10 flex flex-col items-center gap-4">
          <p className="eyebrow">{t.areMarrying}</p>
          <Diamond className="w-40" />
          <p className="font-serif text-lg italic text-ink-soft">
            {view.venue.name.replace(/^Mairie de /, "")} · France
          </p>
        </motion.div>
      </motion.div>

      <motion.a
        href="#letter"
        className="absolute bottom-8 left-1/2 flex -translate-x-1/2 flex-col items-center gap-3"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 3.4, duration: 1 }}
        aria-label={t.scroll}
      >
        <span className="eyebrow text-[0.55rem] opacity-70">{t.scroll}</span>
        <span className="relative block h-10 w-px overflow-hidden bg-line">
          <motion.span
            className="absolute inset-x-0 top-0 h-4 bg-gold"
            animate={reduce ? undefined : { y: ["-100%", "260%"] }}
            transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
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
        <article className="paper-grain relative bg-paper px-7 py-14 shadow-[0_40px_80px_-50px_rgba(80,55,20,.45)] sm:px-16 sm:py-20">
          <div className="pointer-events-none absolute inset-[7px] border border-line" />
          <div className="pointer-events-none absolute inset-[11px] border border-line/50" />

          <p className="font-script text-[2.6rem] leading-none text-accent sm:text-5xl">
            {t.dear ? `${t.dear} ` : ""}
            {greeting},
          </p>

          <div className="mt-9 space-y-6 font-serif text-[1.2rem] leading-[1.75] text-ink-soft sm:text-[1.32rem]">
            {paragraphs.map((p, i) => (
              <Reveal key={i} delay={i * 0.08}>
                <p
                  className={
                    i === 0
                      ? "first-letter:float-left first-letter:mt-1 first-letter:mr-3 first-letter:font-serif first-letter:text-[4.2rem] first-letter:leading-[0.8] first-letter:font-normal first-letter:text-gold-deep"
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
            <p className="mt-2 font-script text-[1.9rem] leading-tight text-gold-deep sm:text-[2.3rem]">
              {view.partnerOneFirst} &amp; {view.partnerTwoFirst}
            </p>
          </Reveal>
        </article>
      </Reveal>
    </section>
  );
}

/* ── Date & countdown ───────────────────────────────────────────────────── */
export function DateSection({ view, t, lang, icsUrl }: S & { icsUrl: string }) {
  const d = dateParts(view.date, lang);
  return (
    <section className="px-6 py-24 text-center sm:py-32">
      <Reveal>
        <p className="eyebrow">{t.theDate}</p>
        <p className="mt-8 font-sans text-[0.78rem] uppercase tracking-[0.5em] text-ink-soft">{d.weekday}</p>
      </Reveal>

      <Reveal delay={0.1} className="mx-auto mt-6 grid max-w-xl grid-cols-[1fr_auto_1fr] items-center">
        <span className="border-y border-line py-3 font-serif text-xl italic text-ink-soft capitalize sm:text-2xl">
          {d.month}
        </span>
        <span className="gold-foil px-6 font-serif text-[clamp(6rem,30vw,11rem)] leading-[0.9] font-light sm:px-10">
          {d.day}
        </span>
        <span className="border-y border-line py-3 font-serif text-xl italic text-ink-soft sm:text-2xl">{d.year}</span>
      </Reveal>

      <Reveal delay={0.2}>
        <p className="mt-6 font-serif text-2xl font-light text-ink">
          <span className="italic text-ink-soft">{t.at}</span> {formatTime(view.time, lang)}
        </p>
      </Reveal>

      {view.showCountdown && (
        <Reveal delay={0.15} className="mx-auto mt-20 max-w-lg">
          <p className="mb-7 font-script text-[2rem] leading-none text-gold-deep">{t.countdownTitle}</p>
          <Countdown targetIso={view.targetIso} t={t} />
        </Reveal>
      )}

      <Reveal delay={0.1} className="mt-14 flex flex-wrap items-center justify-center gap-x-6 gap-y-3">
        <span className="eyebrow text-[0.6rem] text-taupe">{t.addToCalendar}</span>
        <a href={icsUrl} className="font-serif text-lg italic text-accent underline decoration-line underline-offset-6 hover:decoration-accent">
          {t.appleOutlook}
        </a>
        <a
          href={view.googleCalendarUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="font-serif text-lg italic text-accent underline decoration-line underline-offset-6 hover:decoration-accent"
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
          transition={{ duration: 1.6, ease: SILK }}
        />
        <ol className="space-y-16">
          {items.map((it, i) => (
            <Reveal key={i} delay={0.2 + i * 0.25}>
              <li className="relative grid grid-cols-[5.25rem_1fr] items-start sm:grid-cols-2 sm:gap-12">
                <span className="pr-6 text-right font-serif text-xl font-light text-gold-deep italic sm:pr-0">
                  {it.time}
                </span>
                <span className="absolute top-[0.7rem] left-[5.25rem] h-2.5 w-2.5 -translate-x-1/2 rotate-45 border border-gold bg-paper sm:left-1/2" />
                <div className="pl-7 sm:pl-0">
                  <p className="font-serif text-2xl text-ink">{it.title}</p>
                  <p className="mt-1 font-serif text-base italic text-ink-soft">{it.body}</p>
                  <p
                    className={
                      it.pending
                        ? "mt-2 font-serif text-base text-taupe italic"
                        : "mt-2 font-sans text-[0.68rem] tracking-[0.22em] text-gold-deep uppercase"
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
        <p className="eyebrow">{t.location}</p>
      </Reveal>
      <TownHall className="mx-auto mt-10 w-full max-w-sm" />
      <Reveal delay={0.2}>
        <h3 className="mt-8 font-serif text-[2.3rem] leading-tight font-light text-ink sm:text-5xl">{view.venue.name}</h3>
        <p className="mx-auto mt-3 max-w-xs font-serif text-lg italic text-ink-soft">{view.venue.address}</p>
        <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
          <a
            href={view.venue.mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="border border-accent bg-accent px-8 py-3.5 font-sans text-[0.68rem] uppercase tracking-[0.3em] text-paper transition-colors duration-500 hover:bg-accent-soft"
          >
            {t.directions}
          </a>
          <a
            href={view.venue.appleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="border border-line px-8 py-3.5 font-sans text-[0.68rem] uppercase tracking-[0.3em] text-ink transition-colors duration-500 hover:border-accent hover:text-accent"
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
    <section className="bg-paper-deep/70 px-6 py-24 text-center sm:py-32">
      {r && (
        <Reveal>
          <p className="eyebrow">{t.dinnerTitle}</p>
          <h3 className="mt-6 font-serif text-[2.3rem] leading-tight font-light text-ink sm:text-5xl">{r.name}</h3>
          {r.time && <p className="mt-3 font-serif text-xl italic text-gold-deep">{r.time}</p>}
          {r.address && <p className="mx-auto mt-3 max-w-xs font-serif text-lg italic text-ink-soft">{r.address}</p>}
          {r.mapsUrl && (
            <a
              href={r.mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-8 inline-block border border-line px-8 py-3.5 font-sans text-[0.68rem] uppercase tracking-[0.3em] text-ink transition-colors duration-500 hover:border-accent hover:text-accent"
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
          <p className="mx-auto mt-4 max-w-md font-serif text-xl italic text-ink-soft">{dress}</p>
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
    <footer className="relative overflow-hidden px-6 pt-28 pb-20 text-center">
      <GoldMotes count={14} />
      <Reveal>
        <Monogram size={120} animated className="mx-auto" />
      </Reveal>
      <Reveal delay={0.2}>
        <p className="mx-auto mt-10 max-w-md font-serif text-[1.35rem] leading-relaxed font-light italic text-ink-soft">
          {msg}
        </p>
      </Reveal>
      <Reveal delay={0.35}>
        <p className="mt-10 font-script text-[2.2rem] leading-tight text-accent sm:text-[2.6rem]">
          {view.partnerOneFirst} &amp; {view.partnerTwoFirst}
        </p>
        <p className="eyebrow mt-6">
          {toRoman(d)} · {toRoman(m)} · {toRoman(y)}
        </p>
      </Reveal>
    </footer>
  );
}
