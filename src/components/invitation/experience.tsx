"use client";

import { AnimatePresence, MotionConfig, motion, useReducedMotion } from "framer-motion";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useState, type CSSProperties } from "react";
import { markOpened } from "@/app/invitation/actions";
import { dictionaries } from "@/lib/i18n";
import type { InvitationView } from "@/lib/invitation-view";
import { ACCENT_PRESETS, PAPER_PRESETS, normaliseAccent, normalisePaper } from "@/lib/theme";
import type { Lang, PublicGuest } from "@/lib/types";
import { SoundControl, SoundProvider } from "../audio/sound";
import { GoldLeaf } from "../fx/gold-leaf";
import { Daylight } from "../fx/light";
import { LanguageToggle } from "./controls";
import { FinalPage } from "./final-page";
import { Guestbook } from "./guestbook";
import { RsvpSection } from "./rsvp";
import { SealReply } from "./seal-reply";
import { Gallery } from "./gallery";
import { Closing, DateSection, Evening, Hero, Letter, Programme, Venue } from "./sections";

type Stage = "intro" | "revealing" | "open";

// the opening envelope is only needed once per visit: load it on its own
const EnvelopeIntro = dynamic(() => import("./envelope-intro").then((m) => m.EnvelopeIntro), { ssr: false });

interface Props {
  token: string;
  guest: PublicGuest;
  view: InvitationView;
}

export function InvitationExperience({ token, guest, view }: Props) {
  const [lang, setLang] = useState<Lang>(guest.language);
  const [stage, setStage] = useState<Stage>("intro");
  const [rsvp, setRsvp] = useState(guest.rsvp);
  const [finale, setFinale] = useState(false);
  // an accepted reply is sealed by the guest before the final scene
  const [sealing, setSealing] = useState<PublicGuest["rsvp"] | null>(null);
  const [leaf, setLeaf] = useState<{ key: number; x: number; y: number } | null>(null);
  const reduce = useReducedMotion();
  const [preview, setPreview] = useState(false);
  const t = dictionaries[lang];
  const sessionKey = `invitation-opened:${token}`;

  useEffect(() => {
    // A returning guest in the same browser session skips the opening film.
    const params = new URLSearchParams(window.location.search);
    setPreview(params.get("preview") === "1");
    const storedLang = window.localStorage.getItem("invitation-lang");
    if (storedLang === "en" || storedLang === "fr") setLang(storedLang);
    if (window.sessionStorage.getItem(sessionKey)) setStage("open");
  }, [sessionKey]);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const changeLang = (l: Lang) => {
    setLang(l);
    window.localStorage.setItem("invitation-lang", l);
  };

  const handleBegin = useCallback(() => {
    window.sessionStorage.setItem(sessionKey, "1");
    void markOpened(token, new URLSearchParams(window.location.search).get("preview") === "1");
  }, [sessionKey, token]);

  const handleReveal = useCallback(() => {
    window.scrollTo(0, 0);
    setStage("revealing");
  }, []);

  const handleDone = useCallback(() => setStage("open"), []);

  const accent = ACCENT_PRESETS[normaliseAccent(view.theme.accent)];
  const paper = PAPER_PRESETS[normalisePaper(view.theme.paper)];
  const themeVars = {
    "--accent": accent.accent,
    "--accent-soft": accent.soft,
    "--paper": paper.paper,
    "--paper-deep": paper.deep,
    backgroundColor: paper.paper,
  } as CSSProperties;

  const intro = stage !== "open";

  return (
    <MotionConfig reducedMotion="user">
      <SoundProvider defaultOn={view.sound.defaultOn} musicEnabled={view.sound.musicEnabled} trackUrl={view.musicUrl}>
      <div style={themeVars} className="paper-grain min-h-[100svh] text-ink">
        {intro && (
          <EnvelopeIntro
            view={view}
            t={t}
            lang={lang}
            recipient={guest.greetingName}
            onBegin={handleBegin}
            onReveal={handleReveal}
            onDone={handleDone}
          />
        )}

        <div className="fixed top-[max(1rem,env(safe-area-inset-top))] right-4 z-[45] flex items-center gap-2 sm:right-6">
          <LanguageToggle lang={lang} onChange={changeLang} tone={stage === "intro" ? "dark" : "light"} />
        </div>
        <div className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-4 z-[45] sm:left-6">
          <SoundControl t={t} tone={stage === "intro" ? "dark" : "light"} />
        </div>

        {preview && (
          <div className="fixed inset-x-0 top-0 z-[60] bg-ink/90 py-1.5 text-center font-sans text-[0.62rem] tracking-[0.18em] text-paper uppercase">
            {t.previewBanner}
          </div>
        )}

        {stage !== "intro" && <Daylight />}

        {stage !== "intro" && (
          <main>
            <Hero view={view} t={t} lang={lang} greeting={guest.greetingName} play={stage === "open" || stage === "revealing"} />
            <Letter view={view} t={t} lang={lang} greeting={guest.greetingName} />
            <Gallery photos={view.photos} t={t} />
            <DateSection view={view} t={t} lang={lang} icsUrl={`/invitation/${token}/calendar`} />
            <Programme view={view} t={t} lang={lang} />
            <Venue view={view} t={t} lang={lang} />
            <Evening view={view} t={t} lang={lang} />
            <RsvpSection
              token={token}
              guest={guest}
              rsvp={rsvp}
              open={view.rsvpOpen}
              deadline={view.rsvpDeadline}
              questions={view.questions}
              t={t}
              lang={lang}
              onSubmitted={(r) => {
                setRsvp(r);
                if (r.status === "accepted" && !reduce) setSealing(r);
                else setFinale(true);
              }}
            />
            {view.guestbookEnabled && (
              <Guestbook
                token={token}
                defaultName={guest.greetingName}
                entries={view.guestbook}
                showEntries={view.guestbookPublic}
                t={t}
              />
            )}
            <Closing view={view} t={t} lang={lang} />
          </main>
        )}

        <AnimatePresence>
          {sealing && (
            <SealReply
              key="seal"
              name={guest.greetingName}
              attendees={sealing.attendees || 1}
              date={view.date}
              t={t}
              onLeaf={(o) => setLeaf({ key: Date.now(), ...o })}
              onDone={() => {
                setFinale(true);
                setSealing(null);
              }}
            />
          )}
        </AnimatePresence>
        {leaf && <GoldLeaf key={leaf.key} origin={leaf} onEnd={() => setLeaf(null)} />}

        <AnimatePresence>
          {finale && (
            <FinalPage
              key="finale"
              name={guest.firstName}
              accepted={rsvp.status === "accepted"}
              view={view}
              lang={lang}
              t={t}
              onClose={() => setFinale(false)}
            />
          )}
        </AnimatePresence>
      </div>
      </SoundProvider>
    </MotionConfig>
  );
}
