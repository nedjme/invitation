"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useState, useTransition } from "react";
import { signGuestbook } from "@/app/invitation/actions";
import { frenchSpacing, type Dict } from "@/lib/i18n";
import { Reveal } from "./reveal";

export function Guestbook({
  token,
  defaultName,
  entries,
  showEntries,
  t,
}: {
  token: string;
  defaultName: string;
  entries: { author: string; message: string }[];
  showEntries: boolean;
  t: Dict;
}) {
  const [name, setName] = useState(defaultName);
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState(false);
  const [pending, start] = useTransition();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pending || !name.trim() || !message.trim()) return;
    setError(false);
    start(async () => {
      const res = await signGuestbook(token, { name, message });
      if (res.ok) {
        setSent(true);
        setMessage("");
      } else setError(true);
    });
  };

  return (
    <section className="px-6 py-24 sm:py-32">
      <div className="mx-auto max-w-xl">
        <Reveal className="text-center">
          <p className="eyebrow">{t.guestbook}</p>
          <h2 className="mt-5 font-serif text-[2.2rem] leading-tight font-light text-ink sm:text-5xl">
            {t.guestbookTitle}
          </h2>
          <p className="mx-auto mt-4 max-w-md font-serif text-lg italic text-ink-soft">{t.guestbookIntro}</p>
        </Reveal>

        <Reveal delay={0.1} className="mt-12">
          <AnimatePresence mode="wait" initial={false}>
            {sent ? (
              <motion.div
                key="thanks"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                className="text-center"
              >
                <p className="font-serif text-4xl font-light text-accent italic">{t.thankYou}</p>
                <p className="mt-3 font-serif text-lg italic text-ink-soft">{t.guestbookThanks}</p>
                {showEntries && <p className="mt-1 font-serif text-base italic text-taupe">{t.guestbookModerated}</p>}
              </motion.div>
            ) : (
              <motion.form key="form" onSubmit={submit} exit={{ opacity: 0 }} className="space-y-8">
                <label className="block">
                  <span className="eyebrow text-[0.6rem]">{t.yourName}</span>
                  <input className="field" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} required />
                </label>
                <label className="block">
                  <span className="eyebrow text-[0.6rem]">{t.yourWish}</span>
                  <textarea
                    className="field"
                    value={message}
                    maxLength={1500}
                    rows={4}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder={t.messagePlaceholder}
                    required
                  />
                </label>
                {error && <p className="text-center font-serif italic text-accent">{t.genericError}</p>}
                <div className="text-center">
                  <button
                    type="submit"
                    disabled={pending || !message.trim() || !name.trim()}
                    className="border border-accent px-9 py-4 font-sans text-[0.66rem] font-medium uppercase tracking-[0.3em] text-accent transition-colors duration-500 hover:bg-accent hover:text-paper disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-accent"
                  >
                    {pending ? t.sending : t.sign}
                  </button>
                </div>
              </motion.form>
            )}
          </AnimatePresence>
        </Reveal>
      </div>

      {showEntries && entries.length > 0 && (
        <div className="mx-auto mt-20 max-w-4xl">
          <Reveal>
            <p className="eyebrow mb-10 text-center">{t.fromOurGuests}</p>
          </Reveal>
          <div className="columns-1 gap-5 sm:columns-2">
            {entries.map((e, i) => (
              <Reveal key={i} delay={(i % 4) * 0.08} className="mb-5 break-inside-avoid">
                <figure className="relative rounded-t-[2.5rem] border border-line bg-paper px-7 pt-10 pb-7">
                  <span className="absolute top-2 left-1/2 -translate-x-1/2 font-serif text-5xl leading-none text-gold/70">“</span>
                  <blockquote className="font-serif text-[1.1rem] leading-relaxed text-ink-soft italic">
                    {frenchSpacing(e.message)}
                  </blockquote>
                  <figcaption className="mt-5 flex items-center gap-3 font-sans text-[0.66rem] font-medium tracking-[0.24em] text-gold-deep uppercase">
                    <span className="h-px w-6 bg-gold/60" aria-hidden />
                    {e.author}
                  </figcaption>
                </figure>
              </Reveal>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
