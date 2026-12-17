"use client";

import { motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import type { Dict } from "@/lib/i18n";
import type { Lang } from "@/lib/types";

const pill =
  "flex items-center gap-2 rounded-full border border-line bg-paper/75 px-3.5 py-2 text-ink shadow-[0_4px_18px_-10px_rgba(80,55,20,.35)] backdrop-blur-md";

export function LanguageToggle({ lang, onChange }: { lang: Lang; onChange: (l: Lang) => void }) {
  return (
    <div className={`${pill} font-sans text-[0.65rem] tracking-[0.25em]`} role="group" aria-label="Language">
      {(["en", "fr"] as const).map((l, i) => (
        <span key={l} className="flex items-center gap-2">
          {i > 0 && <span className="h-3 w-px bg-line" />}
          <button
            type="button"
            onClick={() => onChange(l)}
            aria-pressed={lang === l}
            className={`uppercase transition-colors ${lang === l ? "text-accent" : "text-taupe hover:text-ink"}`}
          >
            {l}
          </button>
        </span>
      ))}
    </div>
  );
}

/** Discreet soundtrack control. Audio is only ever loaded after a tap. */
export function MusicToggle({ src, t }: { src: string; t: Dict }) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => () => audio.current?.pause(), []);

  const toggle = async () => {
    if (!audio.current) {
      audio.current = new Audio(src);
      audio.current.loop = true;
      audio.current.volume = 0;
    }
    const a = audio.current;
    if (playing) {
      a.pause();
      setPlaying(false);
      return;
    }
    try {
      await a.play();
      setPlaying(true);
      // gentle fade-in
      let v = 0;
      const id = window.setInterval(() => {
        v = Math.min(0.55, v + 0.05);
        a.volume = v;
        if (v >= 0.55) window.clearInterval(id);
      }, 120);
    } catch {
      setPlaying(false);
    }
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={playing ? t.pauseMusic : t.playMusic}
      aria-pressed={playing}
      className={`${pill} h-10`}
    >
      <span className="flex h-3.5 items-end gap-[3px]" aria-hidden>
        {[0.55, 1, 0.75, 0.4].map((h, i) => (
          <motion.span
            key={i}
            className="w-[2px] rounded-full bg-gold-deep"
            style={{ height: "100%", originY: 1 }}
            animate={playing ? { scaleY: [h, 0.25, 1, h] } : { scaleY: 0.25 }}
            transition={
              playing ? { duration: 1.1 + i * 0.17, repeat: Infinity, ease: "easeInOut" } : { duration: 0.4 }
            }
          />
        ))}
      </span>
      <span className="font-sans text-[0.62rem] uppercase tracking-[0.25em]">{t.music}</span>
    </button>
  );
}
