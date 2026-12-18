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
import { ThreadField } from "../threads/field";
import { LanguageToggle } from "./controls";
import { FinalPage } from "./final-page";
import { SealReply } from "./seal-reply";
import { Stage } from "./stage";

type Stage = "intro" | "revealing" | "open";

// the opening envelope is only needed once per visit: load it on its own
const EnvelopeIntro = dynamic(() => import("./envelope-intro").then((m) => m.EnvelopeIntro), {
  ssr: false,
  // the intro's own darkness while it loads, so the page never flashes light first
  loading: () => (
    <div className="fixed inset-0 z-40" style={{ background: "radial-gradient(110% 85% at 50% 44%, #3d5344 0%, #2c3d32 42%, #18221b 100%)" }} />
  ),
});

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
  // a guest coming out of the envelope has just seen the cover: start at the letter
  const [fromEnvelope, setFromEnvelope] = useState(false);
  const [tone, setTone] = useState<"light" | "dark">("light");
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

  const handleReveal = useCallback((opened: boolean) => {
    setFromEnvelope(opened);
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
          <LanguageToggle lang={lang} onChange={changeLang} tone={stage === "intro" ? "dark" : tone} />
        </div>
        <div
          className={`fixed left-4 z-[45] sm:left-6 ${
            stage === "intro" ? "bottom-[max(1rem,env(safe-area-inset-bottom))]" : "top-[max(1rem,env(safe-area-inset-top))]"
          }`}
        >
          <SoundControl t={t} tone={stage === "intro" ? "dark" : tone} />
        </div>

        {preview && (
          <div className="fixed inset-x-0 top-0 z-[60] bg-ink/90 py-1.5 text-center font-sans text-[0.62rem] tracking-[0.18em] text-paper uppercase">
            {t.previewBanner}
          </div>
        )}

        {/* the gold threads, over everything from the first second to the last */}
        <ThreadField still={!!reduce} />

        {stage !== "intro" && (
          <main>
            <Stage
              view={view}
              t={t}
              lang={lang}
              token={token}
              guest={guest}
              rsvp={rsvp}
              start={fromEnvelope ? "letter" : "cover"}
              hush={!!sealing || finale}
              onTone={setTone}
              onSubmitted={(r) => {
                setRsvp(r);
                if (r.status === "accepted" && !reduce) setSealing(r);
                else setFinale(true);
              }}
            />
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
