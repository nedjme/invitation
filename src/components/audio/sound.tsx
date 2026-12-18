"use client";

import { AnimatePresence, motion } from "framer-motion";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { AudioEngine, Sfx } from "@/lib/audio/engine";
import type { Dict } from "@/lib/i18n";

/*
 * Sound for the guest experience. The audio engine is only created inside a
 * user gesture (browsers forbid sound before one), never autoplays, and the
 * guest's choices are kept for the browser session.
 */

type Prefs = { on: boolean; music: number; sfx: number };
const KEY = "invitation-sound";

interface SoundApi {
  prefs: Prefs;
  /** True once the guest has interacted and audio may play. */
  unlocked: boolean;
  /** Call from a click/tap handler: creates or resumes the audio context. */
  unlock: () => void;
  setOn: (on: boolean) => void;
  setMusic: (v: number) => void;
  setSfx: (v: number) => void;
  play: (s: Sfx) => void;
  startMusic: () => void;
}

const Ctx = createContext<SoundApi | null>(null);
export const useSound = () => {
  const v = useContext(Ctx);
  if (!v) throw new Error("useSound outside SoundProvider");
  return v;
};

export function SoundProvider({
  children,
  defaultOn,
  musicEnabled,
  trackUrl,
}: {
  children: React.ReactNode;
  defaultOn: boolean;
  musicEnabled: boolean;
  trackUrl: string | null;
}) {
  const [prefs, setPrefs] = useState<Prefs>({ on: defaultOn, music: 0.7, sfx: 0.85 });
  const [unlocked, setUnlocked] = useState(false);
  const engine = useRef<AudioEngine | null>(null);
  const EngineCtor = useRef<typeof AudioEngine | null>(null);
  const musicWanted = useRef(false);

  // restore this session's choices
  useEffect(() => {
    try {
      const saved = JSON.parse(window.sessionStorage.getItem(KEY) ?? "null") as Prefs | null;
      if (saved && typeof saved.on === "boolean") setPrefs(saved);
    } catch {
      /* ignore */
    }
    // the engine module is small; fetch it early so the first tap is instant
    void import("@/lib/audio/engine").then((m) => (EngineCtor.current = m.AudioEngine));
  }, []);

  useEffect(() => {
    window.sessionStorage.setItem(KEY, JSON.stringify(prefs));
    engine.current?.setLevels(prefs);
  }, [prefs]);

  useEffect(() => () => engine.current?.dispose(), []);

  // Phones only let sound start from a gesture that has finished (a tap's
  // end, a click, a key), not from a finger going down or dragging. So every
  // such gesture anywhere on the page wakes the sound if it is still asleep,
  // and starts music that was asked for before it was allowed.
  const prefsRef = useRef(prefs);
  const unlockRef = useRef<() => void>(() => {});
  useEffect(() => {
    prefsRef.current = prefs;
  }, [prefs]);
  useEffect(() => {
    const wake = () => {
      if (!prefsRef.current.on || engine.current?.awake) return;
      unlockRef.current();
    };
    const events = ["pointerup", "touchend", "click", "keydown"] as const;
    events.forEach((e) => window.addEventListener(e, wake, { capture: true, passive: true }));
    return () => events.forEach((e) => window.removeEventListener(e, wake, { capture: true }));
  }, []);

  const unlock = useCallback(() => {
    if (!EngineCtor.current) return;
    if (!engine.current) {
      try {
        engine.current = new EngineCtor.current();
      } catch {
        return; // no Web Audio: stay silent
      }
    }
    engine.current.resume();
    engine.current.setLevels(prefs);
    setUnlocked(true);
    if (musicWanted.current && musicEnabled) engine.current.startMusic(trackUrl);
  }, [prefs, musicEnabled, trackUrl]);
  useEffect(() => {
    unlockRef.current = unlock;
  }, [unlock]);

  const api = useMemo<SoundApi>(
    () => ({
      prefs,
      unlocked,
      unlock,
      setOn: (on) => {
        setPrefs((p) => ({ ...p, on }));
        if (on) unlock();
      },
      setMusic: (music) => setPrefs((p) => ({ ...p, music })),
      setSfx: (sfx) => setPrefs((p) => ({ ...p, sfx })),
      play: (s) => {
        if (prefs.on) engine.current?.play(s);
      },
      startMusic: () => {
        musicWanted.current = true;
        if (musicEnabled) engine.current?.startMusic(trackUrl);
      },
    }),
    [prefs, unlocked, unlock, musicEnabled, trackUrl],
  );

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

/* ── Control ──────────────────────────────────────────────────────────── */

export function SoundControl({ t, tone = "light" }: { t: Dict; tone?: "light" | "dark" }) {
  const s = useSound();
  const [open, setOpen] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const on = s.prefs.on;

  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => !panel.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("pointerdown", close);
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("pointerdown", close);
      window.removeEventListener("keydown", esc);
    };
  }, [open]);

  const dark = tone === "dark";
  const shell = dark
    ? "border-[#c5a66d]/35 bg-[#1f2b23]/55 text-[#efe4c8]"
    : "border-line bg-paper/80 text-ink shadow-[0_4px_18px_-10px_rgba(68,53,47,.4)]";

  return (
    <div ref={panel} className="relative">
      <div className={`flex items-center rounded-full border backdrop-blur-md transition-colors duration-700 ${shell}`}>
        <button
          type="button"
          onClick={() => s.setOn(!on)}
          aria-pressed={on}
          aria-label={on ? t.soundMute : t.soundUnmute}
          className="flex h-10 items-center gap-2.5 pr-1 pl-3.5 font-sans sm:pr-2 text-[0.6rem] font-medium tracking-[0.24em] uppercase"
        >
          <span className="flex h-3.5 w-[18px] items-end gap-[3px]" aria-hidden>
            {[0.5, 1, 0.7, 0.35].map((h, i) => (
              <motion.span
                key={i}
                className={`w-[2px] rounded-full ${dark ? "bg-[#ddcb9f]" : "bg-gold-deep"}`}
                style={{ height: "100%", originY: 1 }}
                animate={on && s.unlocked ? { scaleY: [h, 0.3, 1, h] } : { scaleY: 0.18 }}
                transition={on && s.unlocked ? { duration: 1.4 + i * 0.25, repeat: Infinity, ease: "easeInOut" } : { duration: 0.4 }}
              />
            ))}
          </span>
          <span className="sr-only sm:not-sr-only">{on ? t.soundOn : t.soundOff}</span>
        </button>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-label={t.soundSettings}
          className="flex h-10 w-9 items-center justify-center opacity-70 transition-opacity hover:opacity-100"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
            <path d="M4 7h10M18 7h2M4 17h4M12 17h8" />
            <circle cx="16" cy="7" r="2" />
            <circle cx="10" cy="17" r="2" />
          </svg>
        </button>
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4 }}
            transition={{ duration: 0.25 }}
            className={`absolute bottom-full left-0 mb-2 w-60 rounded-2xl border p-4 backdrop-blur-xl ${shell}`}
          >
            <Slider label={t.music} value={s.prefs.music} onChange={s.setMusic} dark={dark} />
            <Slider label={t.effects} value={s.prefs.sfx} onChange={s.setSfx} dark={dark} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Slider({ label, value, onChange, dark }: { label: string; value: number; onChange: (v: number) => void; dark: boolean }) {
  return (
    <label className="mb-3 block last:mb-0">
      <span className="mb-1.5 flex justify-between font-sans text-[0.58rem] font-medium tracking-[0.22em] uppercase opacity-80">
        {label}
        <span className="tabular-nums">{Math.round(value * 100)}</span>
      </span>
      <input
        type="range"
        min={0}
        max={1}
        step={0.05}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className={`h-1 w-full cursor-pointer appearance-none rounded-full ${dark ? "bg-[#c5a66d]/30 accent-[#ddcb9f]" : "bg-line accent-[#84693c]"}`}
      />
    </label>
  );
}
