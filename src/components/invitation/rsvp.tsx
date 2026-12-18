"use client";

import { AnimatePresence, motion, useReducedMotion, type Variants } from "framer-motion";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition, type ReactNode } from "react";
import { submitRsvp } from "@/app/invitation/actions";
import { dictionaries, type Dict } from "@/lib/i18n";
import { formatDate, formatLongDate, toRoman } from "@/lib/time";
import type { Accommodation, CustomQuestion, Lang, PublicGuest } from "@/lib/types";
import { useSound } from "../audio/sound";
import { Rosette } from "../brand/animated-emblem";
import { Emblem } from "../brand/emblem";
import { Star8 } from "../ornaments";

const SILK = [0.22, 1, 0.36, 1] as const;

type Rsvp = PublicGuest["rsvp"];
type Choice = "accepted" | "declined";

/** The small symbol the gold threads draw above each step of the reply. */
export type Sigil =
  | { kind: "knot" }
  | { kind: "coil"; n: number }
  | { kind: "door" }
  | { kind: "tagine" }
  | { kind: "letter" }
  | { kind: "seal" };

interface RsvpProps {
  token: string;
  guest: PublicGuest;
  rsvp: Rsvp;
  open: boolean;
  deadline: string | null;
  questions: CustomQuestion[];
  t: Dict;
  lang: Lang;
  /** The chapter's number, for its heading. */
  chapter: number;
  onSubmitted: (rsvp: Rsvp) => void;
  /** Tells the threads which symbol to draw. */
  onSigil?: (s: Sigil) => void;
}

/**
 * The guest's answer: a short ritual, one question at a time, each with its
 * own symbol drawn by the threads above it, ending on the reply card they
 * seal. Once sent, the same place shows their reply.
 */
export function RsvpSection(props: RsvpProps) {
  const { rsvp, open, t, chapter, onSigil } = props;
  const responded = rsvp.status !== "pending";
  const [editing, setEditing] = useState(!responded);
  const { play } = useSound();
  const mode = !open && !responded ? "closed" : editing && open ? "form" : "summary";

  useEffect(() => {
    if (mode !== "form") onSigil?.(mode === "summary" ? { kind: "seal" } : { kind: "knot" });
  }, [mode, onSigil]);

  return (
    <section id="rsvp" className="relative mx-auto w-full max-w-xl">
      <AnimatePresence mode="wait" initial={false}>
        {mode === "closed" ? (
          <motion.div key="closed" className="text-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <Mark chapter={chapter} t={t} />
            <p className="mx-auto mt-6 max-w-sm font-serif text-lg italic text-ink-soft">{t.rsvpClosed}</p>
          </motion.div>
        ) : mode === "form" ? (
          <motion.div key="form" exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.4 }}>
            <Ritual
              {...props}
              onCancel={responded ? () => setEditing(false) : undefined}
              onDone={(r) => {
                setEditing(false);
                props.onSubmitted(r);
              }}
            />
          </motion.div>
        ) : (
          <motion.div key="summary" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: SILK }}>
            <Mark chapter={chapter} t={t} />
            <div className="mt-6">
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
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

/** The chapter's mark, and how far through the reply the guest is. */
function Mark({ chapter, t, steps = 0, at = 0 }: { chapter: number; t: Dict; steps?: number; at?: number }) {
  return (
    <div className="flex flex-col items-center gap-3">
      <p className="eyebrow flex items-center gap-3">
        <span className="text-gold">
          <Star8 size={9} filled />
        </span>
        {toRoman(chapter)} · {t.chAnswer}
        <span className="text-gold">
          <Star8 size={9} filled />
        </span>
      </p>
      {steps > 1 && (
        <ol aria-hidden className="flex items-center gap-1.5">
          {Array.from({ length: steps }, (_, i) => (
            <motion.li
              key={i}
              className="block h-[2px] rounded-full"
              initial={false}
              animate={{ width: i === at ? 22 : 9, backgroundColor: i <= at ? "#b8955a" : "rgba(68,53,47,.18)" }}
              transition={{ duration: 0.5, ease: SILK }}
            />
          ))}
        </ol>
      )}
    </div>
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

/* ── what the guest eats, kept as plain words in the reply ─────────────── */

type Diet = keyof Dict["diets"];
const DIETS = Object.keys(dictionaries.en.diets) as Diet[];

/** Reads a saved reply back into the choices (in either language). */
function readDiet(text: string | null) {
  const picked = new Set<Diet>();
  const rest: string[] = [];
  for (const part of (text ?? "").split(/\s*,\s*/).filter(Boolean)) {
    const k = DIETS.find((d) => [dictionaries.en, dictionaries.fr].some((x) => x.diets[d].toLowerCase() === part.toLowerCase()));
    if (k) picked.add(k);
    else rest.push(part);
  }
  return { picked, note: rest.join(", ") };
}

/** "Vegetarian, Halal, nuts": empty when they eat everything. */
function writeDiet(picked: Set<Diet>, other: boolean, note: string, t: Dict) {
  return [...DIETS.filter((d) => picked.has(d)).map((d) => t.diets[d]), ...(other && note.trim() ? [note.trim()] : [])].join(", ");
}

/* ── the steps ──────────────────────────────────────────────────────────── */

type StepId = "choice" | "party" | "stay" | "table" | "message" | "review" | `q:${string}`;

const slide: Variants = {
  enter: (d: number) => ({ opacity: 0, x: 26 * d, filter: "blur(6px)" }),
  center: { opacity: 1, x: 0, filter: "blur(0px)", transition: { duration: 0.6, ease: SILK } },
  exit: (d: number) => ({ opacity: 0, x: -26 * d, filter: "blur(6px)", transition: { duration: 0.3 } }),
};

const sigilFor = (at: StepId, people: number): Sigil =>
  at === "party"
    ? { kind: "coil", n: people }
    : at === "stay"
      ? { kind: "door" }
      : at === "table"
        ? { kind: "tagine" }
        : at === "message"
          ? { kind: "letter" }
          : at === "review"
            ? { kind: "seal" }
            : { kind: "knot" };

function Ritual({
  token,
  guest,
  rsvp,
  questions,
  deadline,
  t,
  lang,
  chapter,
  onSigil,
  onDone,
  onCancel,
}: RsvpProps & { onDone: (r: Rsvp) => void; onCancel?: () => void }) {
  const reduce = useReducedMotion();
  const max = guest.maxAttendees;
  const { play } = useSound();

  const [choice, setChoice] = useState<Choice | null>(rsvp.status === "pending" ? null : rsvp.status);
  const [accommodation, setAccommodation] = useState<Accommodation | null>(rsvp.accommodation);
  const [attendees, setAttendees] = useState(Math.min(Math.max(rsvp.attendees || max, 1), max));
  const saved = useMemo(() => readDiet(rsvp.dietary), [rsvp.dietary]);
  const [all, setAll] = useState(rsvp.status === "accepted" && !rsvp.dietary);
  const [picked, setPicked] = useState<Set<Diet>>(saved.picked);
  const [other, setOther] = useState(!!saved.note);
  const [note, setNote] = useState(saved.note);
  const [message, setMessage] = useState(rsvp.message ?? "");
  const [answers, setAnswers] = useState<Record<string, string>>(rsvp.answers ?? {});
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  // bumps each time the guest says yes, so the bloom replays
  const [bloom, setBloom] = useState(0);

  // a reply being changed opens on the card, where any line can be revisited
  const [at, setAt] = useState<StepId>(rsvp.status === "pending" ? "choice" : "review");
  const [dir, setDir] = useState(1);
  // the step right after yes or no greets the guest
  const [greet, setGreet] = useState<StepId | null>(null);

  const stepsFor = useCallback(
    (c: Choice | null): StepId[] => {
      if (!c) return ["choice"];
      const qs = questions.filter((q) => q.audience === "all" || c === "accepted").map((q) => `q:${q.id}` as StepId);
      const yes: StepId[] = c === "accepted" ? [...(max > 1 ? (["party"] as StepId[]) : []), "stay", "table"] : [];
      return ["choice", ...yes, ...qs, "message", "review"];
    },
    [questions, max],
  );
  const steps = stepsFor(choice);
  const idx = Math.max(0, steps.indexOf(at));
  const visibleQuestions = questions.filter((q) => q.audience === "all" || choice === "accepted");
  const question = at.startsWith("q:") ? questions.find((q) => `q:${q.id}` === at) : undefined;

  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const move = useCallback(
    (to: StepId, d: number) => {
      window.clearTimeout(timer.current);
      setDir(d);
      setError(null);
      setGreet((g) => (g === to ? g : null));
      setAt(to);
    },
    [],
  );
  // single choices move on by themselves, after a breath
  const later = (to: StepId, ms: number) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => move(to, 1), reduce ? Math.min(ms, 300) : ms);
  };

  // the threads draw this step's symbol (a beat late while the count is changing)
  useEffect(() => {
    const id = window.setTimeout(() => onSigil?.(sigilFor(at, attendees)), at === "party" ? 220 : 0);
    return () => window.clearTimeout(id);
  }, [at, attendees, onSigil]);

  const choose = (c: Choice) => {
    if (c !== choice) {
      setChoice(c);
      if (c === "accepted") {
        setBloom((b) => b + 1);
        play("accept");
      } else play("paper");
    }
    const next = stepsFor(c)[1];
    setGreet(next);
    later(next, c === "accepted" ? 1500 : 800);
  };

  const canGo =
    at === "choice"
      ? !!choice
      : at === "stay"
        ? !!accommodation
        : question
          ? !question.required || !!answers[question.id]?.trim()
          : true;

  const next = () => {
    if (!canGo || idx >= steps.length - 1) return;
    play("paper");
    move(steps[idx + 1], 1);
  };

  const dietText = writeDiet(picked, other, note, t);

  const submit = () => {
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
        dietary: choice === "accepted" ? dietText : null,
        message,
        answers: Object.fromEntries(visibleQuestions.map((q) => [q.id, answers[q.id] ?? ""])),
      });
      if (res.ok) onDone(res.rsvp);
      else setError(res.error === "closed" ? t.closedError : t.genericError);
    });
  };

  const accLabel: Record<Accommodation, string> = { needed: t.accNeeded, arranged: t.accArranged, unsure: t.accUnsure };

  /* what each step asks */
  const head: Record<string, { title: string; hint?: string | null }> = {
    choice: {
      title: t.rsvpTitle,
      hint: deadline
        ? `${t.replyBy} ${lang === "fr" ? formatDate(deadline, "fr", { day: "numeric", month: "long", year: "numeric" }) : formatLongDate(deadline, "en")}`
        : null,
    },
    party: { title: t.qAttendees, hint: t.attendeesHint(max) },
    stay: { title: t.qAccommodation },
    table: { title: t.qDietary, hint: attendees > 1 ? t.tableHint : t.optional },
    message: { title: choice === "accepted" ? t.qMessage : t.qMessageDeclined, hint: t.optional },
    review: { title: t.reviewTitle, hint: t.reviewLead },
  };
  const { title, hint } = question
    ? { title: (lang === "fr" && question.label_fr) || question.label, hint: question.required ? t.required : t.optional }
    : head[at];

  const body = (): ReactNode => {
    switch (at) {
      case "choice":
        return (
          <div className="mx-auto grid max-w-lg grid-cols-2 gap-3 sm:gap-5">
            <ChoiceCard selected={choice === "accepted"} dimmed={choice === "declined"} onClick={() => choose("accepted")} label={t.yes} emphasis bloom={bloom} />
            <ChoiceCard selected={choice === "declined"} dimmed={choice === "accepted"} onClick={() => choose("declined")} label={t.no} />
          </div>
        );
      case "party":
        return (
          <div className="flex justify-center">
            <Stepper value={attendees} min={1} max={max} onChange={setAttendees} t={t} />
          </div>
        );
      case "stay":
        return (
          <div role="radiogroup" aria-label={t.qAccommodation} className="mx-auto grid max-w-md gap-2.5">
            {(
              [
                ["needed", t.accNeeded, <KeyIcon key="k" />],
                ["arranged", t.accArranged, <HomeIcon key="h" />],
                ["unsure", t.accUnsure, <MoonIcon key="m" />],
              ] as const
            ).map(([value, label, icon]) => (
              <Option
                key={value}
                checked={accommodation === value}
                icon={icon}
                label={label}
                onSelect={() => {
                  setAccommodation(value);
                  play("paper");
                  later(steps[idx + 1], 700);
                }}
              />
            ))}
          </div>
        );
      case "table":
        return (
          <div className="mx-auto max-w-lg">
            <div className="flex flex-wrap justify-center gap-2">
              <div className="flex w-full justify-center pb-1">
                <Chip
                  on={all}
                  onClick={() => {
                    setAll(!all);
                    if (!all) {
                      setPicked(new Set());
                      setOther(false);
                    }
                  }}
                >
                  {t.dietAll}
                </Chip>
              </div>
              {DIETS.map((d) => (
                <Chip
                  key={d}
                  on={picked.has(d)}
                  onClick={() => {
                    setAll(false);
                    setPicked((p) => {
                      const n = new Set(p);
                      if (n.has(d)) n.delete(d);
                      else n.add(d);
                      return n;
                    });
                  }}
                >
                  {t.diets[d]}
                </Chip>
              ))}
              <Chip
                on={other}
                onClick={() => {
                  setAll(false);
                  setOther(!other);
                }}
              >
                {t.dietOther}
              </Chip>
            </div>
            <AnimatePresence initial={false}>
              {other && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.45, ease: SILK }}
                  className="overflow-hidden"
                >
                  <input
                    className="field mt-5"
                    value={note}
                    maxLength={300}
                    autoFocus
                    aria-label={t.dietOther}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder={t.dietOtherPlaceholder}
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      case "message":
        return (
          <textarea
            className="field"
            value={message}
            maxLength={2000}
            aria-label={title}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={t.messagePlaceholder}
            rows={4}
          />
        );
      case "review": {
        const rows: [StepId, string, ReactNode][] = [
          [
            "choice",
            t.chAnswer,
            choice === "accepted" ? (
              <>
                {t.attending}
                <span className="text-gold-deep">
                  {" "}
                  · {attendees} {attendees > 1 ? t.people : t.person}
                </span>
              </>
            ) : (
              t.notAttending
            ),
          ],
          ...(choice === "accepted"
            ? ([
                ["stay", t.rowStay, accommodation ? accLabel[accommodation] : "—"],
                ["table", t.rowTable, dietText || t.dietAll],
              ] as [StepId, string, ReactNode][])
            : []),
          ...visibleQuestions.map(
            (q) => [`q:${q.id}`, (lang === "fr" && q.label_fr) || q.label, answers[q.id] ? displayAnswer(answers[q.id], t) : "—"] as [StepId, string, ReactNode],
          ),
          ["message", t.rowWords, message.trim() ? <span className="line-clamp-2 short:line-clamp-1">“{message.trim()}”</span> : <span className="text-taupe">{t.noMessage}</span>],
        ];
        return (
          <div className="relative border border-line bg-paper px-5 py-3 short:py-1.5 shadow-[0_24px_50px_-38px_rgba(68,53,47,.6)] sm:px-8">
            <div className="pointer-events-none absolute inset-[5px] border border-line/60" />
            <span className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-paper px-2 text-gold">
              <Star8 size={14} />
            </span>
            <ul className="relative divide-y divide-line/70">
              {rows.map(([step, label, value]) => (
                <li key={step}>
                  <button
                    type="button"
                    onClick={() => {
                      play("paper");
                      move(step, -1);
                    }}
                    className="group flex w-full items-center gap-4 py-3 text-left short:py-2 sm:py-3.5"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block font-sans text-[0.56rem] font-medium tracking-[0.26em] text-taupe uppercase">{label}</span>
                      <span className="mt-1 block font-serif text-[1.08rem] leading-snug text-ink">{value}</span>
                    </span>
                    <span aria-hidden className="text-gold opacity-50 transition-[opacity,transform] duration-300 group-hover:translate-x-0.5 group-hover:opacity-100">
                      ›
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        );
      }
      default:
        return question ? (
          <CustomAnswer
            q={question}
            value={answers[question.id] ?? ""}
            onChange={(v) => {
              setAnswers((a) => ({ ...a, [question.id]: v }));
              if (question.type !== "text") later(steps[idx + 1], 650);
            }}
            t={t}
          />
        ) : null;
    }
  };

  const greeting =
    greet === at ? (
      choice === "accepted" ? (
        <p className="mb-2 font-serif text-[1.35rem] leading-tight text-gold-deep italic">{t.celebrateTitle(guest.firstName)}</p>
      ) : (
        <p className="mx-auto mb-3 max-w-sm font-serif text-[1rem] leading-snug text-accent italic">{t.declinedMsg}</p>
      )
    ) : at === "choice" ? (
      <p className="mb-2 font-serif text-[1.02rem] text-ink-soft italic">{t.chAnswerLead}</p>
    ) : null;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (at === "review") submit();
        else next();
      }}
      noValidate
    >
      <Mark chapter={chapter} t={t} steps={steps.length} at={idx} />

      <div className="mt-5 short:mt-3">
        <AnimatePresence mode="wait" initial={false} custom={dir}>
          <motion.div key={at} custom={dir} variants={slide} initial="enter" animate="center" exit="exit">
            <div className="text-center">
              {greeting}
              <h3 className="font-serif text-[clamp(1.6rem,6vw,2.2rem)] leading-[1.12] font-light text-ink italic">{title}</h3>
              {hint && <p className="mt-2 short:mt-1 font-sans text-[0.6rem] tracking-[0.24em] text-taupe uppercase">{hint}</p>}
            </div>
            <div className="mt-6 short:mt-4">{body()}</div>
          </motion.div>
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {error && (
          <motion.p
            role="alert"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="mt-6 text-center font-serif text-lg italic text-accent"
          >
            {error}
          </motion.p>
        )}
      </AnimatePresence>

      <div className="mt-6 flex min-h-[3.25rem] flex-wrap short:mt-4 items-center justify-center gap-x-6 gap-y-3">
        {idx > 0 && (
          <button
            type="button"
            onClick={() => {
              play("paper");
              move(steps[idx - 1], -1);
            }}
            className="font-sans text-[0.62rem] tracking-[0.26em] text-taupe uppercase transition-colors hover:text-ink"
          >
            ‹ {t.previous}
          </button>
        )}
        {at === "review" ? (
          <button
            type="submit"
            disabled={pending}
            className="relative overflow-hidden rounded-full bg-accent px-9 py-4 font-sans text-[0.66rem] font-medium tracking-[0.3em] text-paper uppercase shadow-[0_18px_30px_-18px_rgba(44,61,50,.9)] transition-[background-color,opacity] duration-500 hover:bg-accent-soft disabled:opacity-70"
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
        ) : (
          (at !== "choice" || choice) && (
            <button
              type="submit"
              disabled={!canGo}
              className="rounded-full bg-accent px-8 py-3.5 font-sans text-[0.62rem] font-medium tracking-[0.28em] text-paper uppercase transition-[background-color,opacity] duration-500 hover:bg-accent-soft disabled:opacity-35"
            >
              {t.continue} ›
            </button>
          )
        )}
      </div>
      {onCancel && at === "review" && (
        <div className="mt-4 text-center">
          <button type="button" onClick={onCancel} className="font-sans text-[0.6rem] tracking-[0.28em] text-taupe uppercase hover:text-ink">
            {t.cancel}
          </button>
        </div>
      )}
    </form>
  );
}

/* ── the pieces ─────────────────────────────────────────────────────────── */

function Option({ checked, onSelect, label, icon }: { checked: boolean; onSelect: () => void; label: string; icon: ReactNode }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      onClick={onSelect}
      className={`flex w-full items-center gap-4 border px-4 py-3 text-left short:py-2 transition-[background-color,border-color,color] duration-500 ${
        checked ? "border-accent bg-accent text-paper" : "border-line bg-paper/60 text-ink hover:border-gold"
      }`}
    >
      <span
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition-colors duration-500 ${
          checked ? "border-[#ecd8a4]/40 text-[#ecd8a4]" : "border-line text-gold-deep"
        }`}
      >
        {icon}
      </span>
      <span className="font-serif text-[1.06rem] leading-snug">{label}</span>
      <motion.span
        aria-hidden
        className="ml-auto text-[#ecd8a4]"
        initial={false}
        animate={{ opacity: checked ? 1 : 0, scale: checked ? 1 : 0.4, rotate: checked ? 45 : 0 }}
        transition={{ duration: 0.5, ease: SILK }}
      >
        <Star8 size={12} filled />
      </motion.span>
    </button>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`inline-flex items-center rounded-full border px-4 py-2.5 font-serif short:py-2 text-[1rem] leading-none transition-[background-color,border-color,color] duration-500 ${
        on ? "border-accent bg-accent text-paper" : "border-line bg-paper/60 text-ink hover:border-gold"
      }`}
    >
      <motion.span
        aria-hidden
        className="flex overflow-hidden text-[#ecd8a4]"
        initial={false}
        animate={{ width: on ? 16 : 0, opacity: on ? 1 : 0 }}
        transition={{ duration: 0.4, ease: SILK }}
      >
        <Star8 size={10} filled />
      </motion.span>
      {children}
    </button>
  );
}

const icon = { width: 22, height: 22, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.3, strokeLinecap: "round", strokeLinejoin: "round" } as const;

function KeyIcon() {
  return (
    <svg {...icon} aria-hidden>
      <circle cx="7.5" cy="12" r="3.6" />
      <circle cx="7.5" cy="12" r="1.2" />
      <path d="M11.1 12h9.4M17.5 12v3M20.5 12v2.2" />
    </svg>
  );
}

function HomeIcon() {
  return (
    <svg {...icon} aria-hidden>
      <path d="M4 20.5V10l8-6 8 6v10.5z" />
      <path d="M9.5 20.5v-5a2.5 2.5 0 0 1 5 0v5" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg {...icon} aria-hidden>
      <path d="M15.5 4.2a8 8 0 1 0 4.3 12.3A6.6 6.6 0 0 1 15.5 4.2z" />
      <path d="M18.5 4.5l.5 1.3 1.3.5-1.3.5-.5 1.3-.5-1.3-1.3-.5 1.3-.5z" />
    </svg>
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
      className={`group relative isolate flex min-h-[11.5rem] flex-col items-center justify-end gap-4 border px-3 pt-7 pb-6 short:min-h-[9.5rem] short:gap-2.5 short:pt-5 short:pb-4 text-center transition-[background-color,border-color,color,box-shadow] duration-700 sm:min-h-[14.5rem] sm:gap-5 sm:px-7 sm:pt-9 ${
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

      <span className="relative flex h-20 w-20 items-center justify-center sm:h-24 sm:w-24">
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
              <Emblem size={58} variant={selected ? "gold" : "mono"} color={selected ? undefined : "#a8843f"} />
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
          emphasis ? "text-[1.15rem] font-normal sm:text-[1.5rem]" : "text-[0.98rem] font-light italic sm:text-[1.15rem]"
        }`}
      >
        {label}
      </span>
    </motion.button>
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
