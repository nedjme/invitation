"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useState, useTransition } from "react";
import { submitRsvp } from "@/app/invitation/actions";
import type { Dict } from "@/lib/i18n";
import { formatDate, formatLongDate } from "@/lib/time";
import type { Accommodation, CustomQuestion, Lang, PublicGuest } from "@/lib/types";
import { useSound } from "../audio/sound";
import { Rosette } from "../brand/animated-emblem";
import { Emblem } from "../brand/emblem";
import { Star8 } from "../ornaments";
import { Reveal } from "./reveal";

const SILK = [0.22, 1, 0.36, 1] as const;

type Rsvp = PublicGuest["rsvp"];
type Choice = "accepted" | "declined";

interface RsvpProps {
  token: string;
  guest: PublicGuest;
  rsvp: Rsvp;
  open: boolean;
  deadline: string | null;
  questions: CustomQuestion[];
  t: Dict;
  lang: Lang;
  onSubmitted: (rsvp: Rsvp) => void;
}

export function RsvpSection(props: RsvpProps) {
  const { rsvp, open, deadline, t, lang } = props;
  const responded = rsvp.status !== "pending";
  const [editing, setEditing] = useState(!responded);
  const { play } = useSound();

  return (
    <section id="rsvp" className="relative px-6 py-24 sm:py-32">
      <div className="mx-auto max-w-xl">
        <Reveal className="text-center">
          <p className="eyebrow">RSVP</p>
          <h2 className="mt-5 font-serif text-[2.4rem] leading-[1.1] font-light text-ink sm:text-[3.2rem]">
            {t.rsvpTitle}
          </h2>
          {deadline && open && (
            <p className="mt-4 font-serif text-lg italic text-ink-soft">
              {t.replyBy} {lang === "fr" ? formatDate(deadline, "fr", { day: "numeric", month: "long", year: "numeric" }) : formatLongDate(deadline, "en")}
            </p>
          )}
        </Reveal>

        <div className="mt-12">
          <AnimatePresence mode="wait" initial={false}>
            {!open && !responded ? (
              <motion.p
                key="closed"
                className="text-center font-serif text-lg italic text-ink-soft"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
              >
                {t.rsvpClosed}
              </motion.p>
            ) : editing && open ? (
              <motion.div key="form" exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.4 }}>
                <RsvpForm
                  {...props}
                  onCancel={responded ? () => setEditing(false) : undefined}
                  onDone={(r) => {
                    setEditing(false);
                    props.onSubmitted(r);
                  }}
                />
              </motion.div>
            ) : (
              <motion.div
                key="summary"
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.7, ease: SILK }}
              >
                <RsvpSummary
                  {...props}
                  onChange={
                    open
                      ? () => {
                          play("paper");
                          setEditing(true);
                        }
                      : undefined
                  }
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}

function RsvpSummary({
  rsvp,
  questions,
  t,
  lang,
  onChange,
}: RsvpProps & { onChange?: () => void }) {
  const accepted = rsvp.status === "accepted";
  const accLabel: Record<Accommodation, string> = {
    needed: t.accNeeded,
    arranged: t.accArranged,
    unsure: t.accUnsure,
  };
  const answered = questions.filter((q) => rsvp.answers[q.id]);
  return (
    <div className="relative border border-line bg-paper px-6 py-10 text-center sm:px-12">
      <div className="pointer-events-none absolute inset-[5px] border border-line/60" />
      <span className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-paper px-2 text-gold">
        <Star8 size={14} />
      </span>
      <p className="eyebrow">{t.yourReply}</p>
      <p className="mt-4 font-serif text-3xl font-light text-ink">
        {accepted ? t.attending : t.notAttending}
        {accepted && rsvp.attendees ? (
          <span className="text-gold-deep">
            {" "}
            · {rsvp.attendees} {rsvp.attendees > 1 ? t.people : t.person}
          </span>
        ) : null}
      </p>
      <div className="mx-auto mt-6 max-w-sm space-y-2 font-serif text-[1.05rem] italic text-ink-soft">
        {accepted && rsvp.accommodation && <p>{accLabel[rsvp.accommodation]}</p>}
        {accepted && rsvp.dietary && <p>{rsvp.dietary}</p>}
        {answered.map((q) => (
          <p key={q.id}>
            <span className="not-italic text-taupe">{(lang === "fr" && q.label_fr) || q.label} — </span>
            {displayAnswer(rsvp.answers[q.id], t)}
          </p>
        ))}
        {rsvp.message && <p className="pt-2">“{rsvp.message}”</p>}
      </div>
      {rsvp.updatedAt && (
        <p className="eyebrow mt-8 text-[0.58rem] text-taupe">
          {t.receivedOn}{" "}
          {new Intl.DateTimeFormat(lang === "fr" ? "fr-FR" : "en-GB", {
            day: "numeric",
            month: "long",
            year: "numeric",
          }).format(new Date(rsvp.updatedAt))}
        </p>
      )}
      {onChange && (
        <button
          type="button"
          onClick={onChange}
          className="mt-6 font-sans text-[0.68rem] uppercase tracking-[0.28em] text-accent underline decoration-line underline-offset-8 transition hover:decoration-accent"
        >
          {t.change}
        </button>
      )}
    </div>
  );
}

const displayAnswer = (v: string, t: Dict) => (v === "yes" ? t.yesShort : v === "no" ? t.noShort : v);

function RsvpForm({
  token,
  guest,
  rsvp,
  questions,
  t,
  lang,
  onDone,
  onCancel,
}: RsvpProps & { onDone: (r: Rsvp) => void; onCancel?: () => void }) {
  const max = guest.maxAttendees;
  const [choice, setChoice] = useState<Choice | null>(rsvp.status === "pending" ? null : rsvp.status);
  const [accommodation, setAccommodation] = useState<Accommodation | null>(rsvp.accommodation);
  const [attendees, setAttendees] = useState(Math.min(Math.max(rsvp.attendees || max, 1), max));
  const [dietary, setDietary] = useState(rsvp.dietary ?? "");
  const [message, setMessage] = useState(rsvp.message ?? "");
  const [answers, setAnswers] = useState<Record<string, string>>(rsvp.answers ?? {});
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const { play } = useSound();
  // bumps each time the guest says yes, so the bloom replays
  const [bloom, setBloom] = useState(0);

  const choose = (c: Choice) => {
    if (c === choice) return;
    setChoice(c);
    if (c === "accepted") {
      setBloom((b) => b + 1);
      play("accept");
    } else {
      play("paper");
    }
  };

  const visibleQuestions = questions.filter((q) => q.audience === "all" || choice === "accepted");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pending || !choice) return;
    setError(null);
    if (choice === "accepted" && !accommodation) return setError(t.chooseAccommodation);
    for (const q of visibleQuestions) {
      if (q.required && !answers[q.id]?.trim()) return setError(t.answerRequired);
    }
    startTransition(async () => {
      const res = await submitRsvp(token, {
        status: choice,
        attendees: choice === "accepted" ? attendees : null,
        accommodation: choice === "accepted" ? accommodation : null,
        dietary: choice === "accepted" ? dietary : null,
        message,
        answers: Object.fromEntries(visibleQuestions.map((q) => [q.id, answers[q.id] ?? ""])),
      });
      if (res.ok) onDone(res.rsvp);
      else setError(res.error === "closed" ? t.closedError : t.genericError);
    });
  };

  return (
    <form onSubmit={submit} noValidate>
      <div className="mx-auto grid max-w-lg grid-cols-2 gap-3 sm:gap-5">
        <ChoiceCard
          selected={choice === "accepted"}
          dimmed={choice === "declined"}
          onClick={() => choose("accepted")}
          label={t.yes}
          emphasis
          bloom={bloom}
        />
        <ChoiceCard
          selected={choice === "declined"}
          dimmed={choice === "accepted"}
          onClick={() => choose("declined")}
          label={t.no}
        />
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {choice && (
          <motion.div
            key={choice}
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.7, ease: SILK }}
            className="overflow-hidden"
          >
            {choice === "accepted" && (
              <motion.p
                className="mt-12 text-center font-serif text-[clamp(2rem,8vw,2.8rem)] leading-tight font-light text-ink"
                initial={{ opacity: 0, filter: "blur(8px)", y: 8 }}
                animate={{ opacity: 1, filter: "blur(0px)", y: 0 }}
                transition={{ duration: 1.3, delay: 0.5, ease: SILK }}
              >
                {t.celebrateTitle(guest.firstName)}
              </motion.p>
            )}
            <p
              className={`mx-auto max-w-md text-center font-serif text-[1.3rem] leading-relaxed font-light italic text-accent ${
                choice === "accepted" ? "mt-4" : "mt-12"
              }`}
            >
              {choice === "accepted" ? t.acceptedMsg : t.declinedMsg}
            </p>

            <div className="mt-12 space-y-12">
              {choice === "accepted" && (
                <>
                  <Question n={1} label={t.qAccommodation}>
                    <div className="space-y-2.5" role="radiogroup" aria-label={t.qAccommodation}>
                      {(
                        [
                          ["needed", t.accNeeded],
                          ["arranged", t.accArranged],
                          ["unsure", t.accUnsure],
                        ] as const
                      ).map(([value, label]) => (
                        <Radio
                          key={value}
                          checked={accommodation === value}
                          onSelect={() => setAccommodation(value)}
                          label={label}
                        />
                      ))}
                    </div>
                  </Question>

                  <Question n={2} label={t.qAttendees} hint={t.attendeesHint(max)}>
                    {max > 1 ? (
                      <Stepper value={attendees} min={1} max={max} onChange={setAttendees} t={t} />
                    ) : (
                      <p className="font-serif text-2xl font-light text-ink">1 {t.person}</p>
                    )}
                  </Question>

                  <Question n={3} label={t.qDietary} hint={t.optional}>
                    <input
                      className="field"
                      value={dietary}
                      maxLength={500}
                      onChange={(e) => setDietary(e.target.value)}
                      placeholder={t.dietaryPlaceholder}
                    />
                  </Question>
                </>
              )}

              {visibleQuestions.map((q, i) => (
                <Question
                  key={q.id}
                  n={choice === "accepted" ? 4 + i : 1 + i}
                  label={(lang === "fr" && q.label_fr) || q.label}
                  hint={q.required ? t.required : t.optional}
                >
                  <CustomAnswer
                    q={q}
                    value={answers[q.id] ?? ""}
                    onChange={(v) => setAnswers((a) => ({ ...a, [q.id]: v }))}
                    t={t}
                  />
                </Question>
              ))}

              <Question
                n={(choice === "accepted" ? 4 : 1) + visibleQuestions.length}
                label={choice === "accepted" ? t.qMessage : t.qMessageDeclined}
                hint={t.optional}
              >
                <textarea
                  className="field"
                  value={message}
                  maxLength={2000}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder={t.messagePlaceholder}
                  rows={4}
                />
              </Question>
            </div>

            <AnimatePresence>
              {error && (
                <motion.p
                  role="alert"
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="mt-8 text-center font-serif text-lg italic text-accent"
                >
                  {error}
                </motion.p>
              )}
            </AnimatePresence>

            <div className="mt-12 flex flex-col items-center gap-5">
              <button
                type="submit"
                disabled={pending}
                className="relative w-full overflow-hidden bg-accent px-10 py-4.5 font-sans text-[0.7rem] font-medium uppercase tracking-[0.32em] text-paper transition-[background-color,opacity] duration-500 hover:bg-accent-soft disabled:opacity-70 sm:w-auto"
              >
                {pending ? t.sending : rsvp.status !== "pending" ? t.update : t.send}
                {pending && (
                  <motion.span
                    className="absolute bottom-0 left-0 h-px w-1/3 bg-[#ddcb9f]"
                    animate={{ x: ["-100%", "320%"] }}
                    transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }}
                  />
                )}
              </button>
              {onCancel && (
                <button
                  type="button"
                  onClick={onCancel}
                  className="font-sans text-[0.65rem] uppercase tracking-[0.28em] text-taupe hover:text-ink"
                >
                  {t.cancel}
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </form>
  );
}

function ChoiceCard({
  selected,
  dimmed,
  onClick,
  label,
  emphasis,
  bloom = 0,
}: {
  selected: boolean;
  dimmed: boolean;
  onClick: () => void;
  label: string;
  emphasis?: boolean;
  /** Changes each time "yes" is chosen: replays the golden bloom. */
  bloom?: number;
}) {
  const reduce = useReducedMotion();
  const blooming = !!emphasis && selected;
  return (
    <motion.button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      whileTap={{ scale: 0.985 }}
      whileHover={reduce || selected ? undefined : { y: -4 }}
      animate={{ opacity: dimmed ? 0.5 : 1, y: 0 }}
      transition={{ duration: 0.6, ease: SILK }}
      className={`group relative isolate flex min-h-[14.5rem] flex-col items-center justify-end gap-5 border px-4 pt-10 pb-7 text-center transition-[background-color,border-color,color,box-shadow] duration-700 sm:min-h-[16rem] sm:px-7 ${
        selected
          ? "border-accent bg-accent text-paper shadow-[0_30px_50px_-30px_rgba(44,61,50,.8)]"
          : "border-line bg-paper/70 text-ink shadow-[0_20px_40px_-34px_rgba(68,53,47,.6)] hover:border-gold"
      }`}
    >
      {/* the golden light that spreads when the guest says yes */}
      {blooming && !reduce && (
        <motion.span
          key={`light-${bloom}`}
          aria-hidden
          className="pointer-events-none absolute top-[42%] left-1/2 -z-10 h-[28rem] w-[28rem] -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={{ background: "radial-gradient(circle, rgba(246,222,160,.95), rgba(214,172,96,.45) 30%, rgba(214,172,96,.14) 52%, transparent 70%)" }}
          initial={{ scale: 0.1, opacity: 0 }}
          animate={{ scale: [0.1, 1.4, 2], opacity: [0, 1, 0] }}
          transition={{ duration: 2.6, times: [0, 0.35, 1], ease: "easeOut" }}
        />
      )}
      <span
        className={`pointer-events-none absolute inset-[5px] border transition-colors duration-700 ${
          selected ? "border-paper/20" : "border-line/50 group-hover:border-line"
        }`}
      />

      <span className="relative flex h-24 w-24 items-center justify-center">
        {emphasis ? (
          <>
            {/* the emblem blossoming out of its star pattern */}
            <motion.span
              aria-hidden
              className="pointer-events-none absolute -inset-6"
              animate={{ opacity: blooming ? 0.55 : 0, scale: blooming ? 1 : 0.6, rotate: blooming ? 0 : -30 }}
              transition={{ duration: 1.6, ease: SILK }}
            >
              <Rosette key={`r-${bloom}`} play={blooming} className="h-full w-full" stroke="#ecd8a4" speed={0.55} weight={1.4} />
            </motion.span>
            <motion.span
              animate={{ scale: blooming ? 1 : 0.82 }}
              transition={{ type: "spring", stiffness: 140, damping: 12, delay: blooming ? 0.25 : 0 }}
            >
              <Emblem size={64} variant={selected ? "gold" : "mono"} color={selected ? undefined : "#a8843f"} />
            </motion.span>
          </>
        ) : (
          <span className={`transition-colors duration-700 ${selected ? "text-[#ddcb9f]" : "text-gold"}`}>
            <motion.span className="block" animate={{ rotate: selected ? 45 : 0 }} transition={{ duration: 0.9, ease: SILK }}>
              <Star8 size={22} filled={selected} />
            </motion.span>
          </span>
        )}
      </span>

      <span
        className={`relative font-serif leading-snug ${
          emphasis ? "text-[1.3rem] font-normal sm:text-[1.55rem]" : "text-[1.05rem] font-light italic sm:text-[1.2rem]"
        }`}
      >
        {label}
      </span>
    </motion.button>
  );
}

function Question({
  n,
  label,
  hint,
  children,
}: {
  n: number;
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <fieldset>
      <legend className="mb-5 flex items-baseline gap-3">
        <span className="font-serif text-lg text-gold-deep italic">{String(n).padStart(2, "0")}</span>
        <span className="font-serif text-[1.3rem] leading-snug font-normal text-ink">{label}</span>
      </legend>
      {hint && <p className="-mt-3 mb-4 pl-8 font-sans text-[0.62rem] uppercase tracking-[0.22em] text-taupe">{hint}</p>}
      <div className="pl-0 sm:pl-8">{children}</div>
    </fieldset>
  );
}

function Radio({ checked, onSelect, label }: { checked: boolean; onSelect: () => void; label: string }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      onClick={onSelect}
      className={`flex w-full items-center gap-4 border px-5 py-4 text-left transition-colors duration-400 ${
        checked ? "border-accent/60 bg-accent/[0.04]" : "border-line hover:border-gold/70"
      }`}
    >
      <span
        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
          checked ? "border-accent" : "border-gold/70"
        }`}
      >
        <motion.span
          className="h-2 w-2 rounded-full bg-accent"
          initial={false}
          animate={{ scale: checked ? 1 : 0 }}
          transition={{ type: "spring", stiffness: 500, damping: 30 }}
        />
      </span>
      <span className="font-serif text-[1.1rem] text-ink">{label}</span>
    </button>
  );
}

function Stepper({
  value,
  min,
  max,
  onChange,
  t,
}: {
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
  t: Dict;
}) {
  const btn =
    "flex h-11 w-11 items-center justify-center rounded-full border border-line text-xl font-light text-ink transition hover:border-accent hover:text-accent disabled:opacity-30 disabled:hover:border-line disabled:hover:text-ink";
  return (
    <div className="flex items-center gap-6">
      <button type="button" className={btn} onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} aria-label="−">
        −
      </button>
      <div className="min-w-[6.5rem] text-center">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={value}
            className="inline-block font-serif text-4xl font-light text-ink tabular-nums"
            initial={{ y: -12, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 12, opacity: 0 }}
            transition={{ duration: 0.35 }}
          >
            {value}
          </motion.span>
        </AnimatePresence>
        <span className="ml-2 font-serif text-lg italic text-ink-soft">{value > 1 ? t.people : t.person}</span>
      </div>
      <button type="button" className={btn} onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} aria-label="+">
        +
      </button>
    </div>
  );
}

function CustomAnswer({
  q,
  value,
  onChange,
  t,
}: {
  q: CustomQuestion;
  value: string;
  onChange: (v: string) => void;
  t: Dict;
}) {
  if (q.type === "yesno") {
    return (
      <div className="grid grid-cols-2 gap-3">
        <Radio checked={value === "yes"} onSelect={() => onChange("yes")} label={t.yesShort} />
        <Radio checked={value === "no"} onSelect={() => onChange("no")} label={t.noShort} />
      </div>
    );
  }
  if (q.type === "choice" && q.options?.length) {
    return (
      <div className="space-y-2.5">
        {q.options.map((o) => (
          <Radio key={o} checked={value === o} onSelect={() => onChange(o)} label={o} />
        ))}
      </div>
    );
  }
  return <input className="field" value={value} maxLength={1000} onChange={(e) => onChange(e.target.value)} />;
}
