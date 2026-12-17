"use client";

import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { useCallback, useEffect, useState, type CSSProperties } from "react";
import { markOpened } from "@/app/invitation/actions";
import { dictionaries } from "@/lib/i18n";
import type { InvitationView } from "@/lib/invitation-view";
import { formatDotted } from "@/lib/time";
import type { Lang, PublicGuest, ThemeAccent, ThemePaper } from "@/lib/types";
import { LanguageToggle, MusicToggle } from "./controls";
import { Envelope } from "./envelope";
import { FinalPage } from "./final-page";
import { Guestbook } from "./guestbook";
import { RsvpSection } from "./rsvp";
import { Closing, DateSection, Evening, Hero, Letter, Programme, Venue } from "./sections";

const ACCENTS: Record<ThemeAccent, { accent: string; soft: string }> = {
  bordeaux: { accent: "#5c1a2b", soft: "#7a2e40" },
  or: { accent: "#7d5f2e", soft: "#977741" },
  nuit: { accent: "#1f2a44", soft: "#34415f" },
  noir: { accent: "#2b2324", soft: "#4a3f3f" },
};
const PAPERS: Record<ThemePaper, { paper: string; deep: string }> = {
  ivory: { paper: "#faf6ef", deep: "#f3ecdf" },
  champagne: { paper: "#f6eee0", deep: "#eee3cf" },
  blanc: { paper: "#fdfcf9", deep: "#f5f1ea" },
};

type Stage = "sealed" | "open";

interface Props {
  token: string;
  guest: PublicGuest;
  view: InvitationView;
}

export function InvitationExperience({ token, guest, view }: Props) {
  const [lang, setLang] = useState<Lang>(guest.language);
  const [stage, setStage] = useState<Stage>("sealed");
  const [rsvp, setRsvp] = useState(guest.rsvp);
  const [finale, setFinale] = useState(false);
  const [preview, setPreview] = useState(false);
  const t = dictionaries[lang];
  const sessionKey = `invitation-opened:${token}`;

  useEffect(() => {
    // A returning guest in the same browser session skips the envelope.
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

  const handleOpenStart = useCallback(() => {
    window.sessionStorage.setItem(sessionKey, "1");
    void markOpened(token, new URLSearchParams(window.location.search).get("preview") === "1");
  }, [sessionKey, token]);

  const handleOpened = useCallback(() => {
    window.scrollTo(0, 0);
    setStage("open");
  }, []);

  const accent = ACCENTS[view.theme.accent] ?? ACCENTS.bordeaux;
  const paper = PAPERS[view.theme.paper] ?? PAPERS.ivory;
  const themeVars = {
    "--accent": accent.accent,
    "--accent-soft": accent.soft,
    "--paper": paper.paper,
    "--paper-deep": paper.deep,
    backgroundColor: paper.paper,
  } as CSSProperties;

  const names = `${view.partnerOneFirst} & ${view.partnerTwoFirst}`;

  return (
    <MotionConfig reducedMotion="user">
      <div style={themeVars} className="paper-grain min-h-[100svh] text-ink">
        <AnimatePresence>
          {stage === "sealed" && (
            <motion.div key="envelope" exit={{ opacity: 0 }} transition={{ duration: 0.3 }}>
              <Envelope
                recipient={guest.greetingName}
                dateLabel={formatDotted(view.date)}
                t={t}
                onOpenStart={handleOpenStart}
                onOpened={handleOpened}
              />
            </motion.div>
          )}
        </AnimatePresence>

        <div className="fixed top-[max(1rem,env(safe-area-inset-top))] right-4 z-[45] flex items-center gap-2 sm:right-6">
          <LanguageToggle lang={lang} onChange={changeLang} />
        </div>
        {view.musicUrl && stage === "open" && (
          <div className="fixed right-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-30 sm:right-6">
            <MusicToggle src={view.musicUrl} t={t} />
          </div>
        )}

        {preview && (
          <div className="fixed inset-x-0 top-0 z-[60] bg-ink/90 py-1.5 text-center font-sans text-[0.62rem] tracking-[0.18em] text-paper uppercase">
            {t.previewBanner}
          </div>
        )}

        {stage === "open" && (
          <motion.main
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 1.2, ease: "easeOut" }}
          >
            <Hero view={view} t={t} lang={lang} />
            <Letter view={view} t={t} lang={lang} greeting={guest.greetingName} />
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
                setFinale(true);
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
          </motion.main>
        )}

        <AnimatePresence>
          {finale && (
            <FinalPage
              key="finale"
              name={guest.firstName}
              accepted={rsvp.status === "accepted"}
              names={names}
              dateLabel={formatDotted(view.date)}
              t={t}
              onClose={() => setFinale(false)}
            />
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
