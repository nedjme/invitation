"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { saveSettings } from "@/app/admin/actions";
import { DEFAULT_TRACK, SCORE, TRACKS } from "@/lib/audio/tracks";
import { DEFAULT_MESSAGE_EN, DEFAULT_MESSAGE_FR } from "@/lib/config";
import { ACCENT_IDS, ACCENT_PRESETS, PAPER_IDS, PAPER_PRESETS } from "@/lib/theme";
import type { CustomQuestion, WeddingSettings } from "@/lib/types";
import { Button, Card, PageHeader, useToast } from "./ui";

const ACCENTS = ACCENT_IDS.map((id) => ({ id, label: ACCENT_PRESETS[id].label, color: ACCENT_PRESETS[id].accent }));
const PAPERS = PAPER_IDS.map((id) => ({ id, label: PAPER_PRESETS[id].label, color: PAPER_PRESETS[id].paper }));

export function SettingsForm({ initial }: { initial: WeddingSettings }) {
  const [s, setS] = useState<WeddingSettings>(initial);
  const [dirty, setDirty] = useState(false);
  const [pending, start] = useTransition();
  const toast = useToast();

  const set = <K extends keyof WeddingSettings>(k: K, v: WeddingSettings[K]) => {
    setS((p) => ({ ...p, [k]: v }));
    setDirty(true);
  };
  const text = (k: keyof WeddingSettings) => ({
    value: (s[k] as string | null) ?? "",
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      set(k, e.target.value as never),
  });

  const save = () =>
    start(async () => {
      const r = await saveSettings(s);
      if (r.ok) {
        toast(r.message ?? "Saved");
        setDirty(false);
      } else toast(r.error, "error");
    });

  const setQuestion = (i: number, patch: Partial<CustomQuestion>) =>
    set(
      "custom_questions",
      s.custom_questions.map((q, j) => (j === i ? { ...q, ...patch } : q)),
    );

  return (
    <>
      <PageHeader eyebrow="Shown on every invitation" title="Wedding settings">
        <Button variant="primary" onClick={save} disabled={pending || !dirty}>
          {pending ? "Saving…" : dirty ? "Save changes" : "Saved"}
        </Button>
      </PageHeader>

      <div className="space-y-5 pb-24">
        <Section title="The couple">
          <Field label="First partner (full name)"><input className="admin-input" {...text("partner_one")} /></Field>
          <Field label="Second partner (full name)"><input className="admin-input" {...text("partner_two")} /></Field>
        </Section>

        <Section title="Date & time" hint="The countdown and calendar invites use this time zone, so every guest counts down to the same moment.">
          <Field label="Wedding date"><input type="date" className="admin-input" {...text("wedding_date")} /></Field>
          <Field label="Ceremony time"><input type="time" className="admin-input" {...text("ceremony_time")} /></Field>
          <Field label="Time zone"><input className="admin-input" {...text("timezone")} placeholder="Europe/Paris" /></Field>
        </Section>

        <Section title="Ceremony">
          <Field label="Venue name"><input className="admin-input" {...text("venue_name")} /></Field>
          <Field label="Venue address"><input className="admin-input" {...text("venue_address")} /></Field>
          <Field label="Google Maps link" wide><input className="admin-input" {...text("venue_maps_url")} /></Field>
        </Section>

        <Section title="Evening dinner" hint="Until you publish it, guests only see “details to follow”.">
          <Toggle
            wide
            checked={s.restaurant_published}
            onChange={(v) => set("restaurant_published", v)}
            label="Show the restaurant on invitations"
          />
          <Field label="Restaurant name"><input className="admin-input" {...text("restaurant_name")} /></Field>
          <Field label="Time (free text)"><input className="admin-input" {...text("restaurant_time")} placeholder="e.g. 19:30 or From 7:30 PM" /></Field>
          <Field label="Address"><input className="admin-input" {...text("restaurant_address")} /></Field>
          <Field label="Google Maps link (optional)"><input className="admin-input" {...text("restaurant_maps_url")} /></Field>
        </Section>

        <Section
          title="Invitation text"
          hint="Leave empty to use our default wording. Placeholders: {date}, {time}, {venue}, {firstName}. Separate paragraphs with a blank line."
        >
          <Field label="Message — English" wide>
            <textarea rows={7} className="admin-input" {...text("invitation_message")} placeholder={DEFAULT_MESSAGE_EN} />
          </Field>
          <Field label="Message — Français" wide>
            <textarea rows={7} className="admin-input" {...text("invitation_message_fr")} placeholder={DEFAULT_MESSAGE_FR} />
          </Field>
          <Field label="Closing words — English"><textarea rows={3} className="admin-input" {...text("closing_message")} /></Field>
          <Field label="Closing words — Français"><textarea rows={3} className="admin-input" {...text("closing_message_fr")} /></Field>
          <Field label="Dress code — English (optional)"><input className="admin-input" {...text("dress_code")} placeholder="e.g. Elegant, in soft colours" /></Field>
          <Field label="Dress code — Français (optional)"><input className="admin-input" {...text("dress_code_fr")} placeholder="ex. Élégant, couleurs douces" /></Field>
        </Section>

        <Section title="Replies (RSVP)" hint="Guests can change their reply with their link until the deadline passes or you close replies.">
          <Toggle checked={s.rsvp_open} onChange={(v) => set("rsvp_open", v)} label="Accept replies" />
          <Field label="Reply deadline"><input type="date" className="admin-input" {...text("rsvp_deadline")} /></Field>

          <div className="sm:col-span-2">
            <p className="admin-label">Additional questions</p>
            <div className="space-y-3">
              {s.custom_questions.map((q, i) => (
                <div key={q.id} className="rounded-xl border border-[#e3dbcb] bg-[#f7f4ed] p-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <input className="admin-input" value={q.label} onChange={(e) => setQuestion(i, { label: e.target.value })} placeholder="Question (English)" />
                    <input className="admin-input" value={q.label_fr ?? ""} onChange={(e) => setQuestion(i, { label_fr: e.target.value })} placeholder="Question (Français)" />
                    <select className="admin-input" value={q.type} onChange={(e) => setQuestion(i, { type: e.target.value as CustomQuestion["type"] })}>
                      <option value="text">Free text</option>
                      <option value="yesno">Yes / No</option>
                      <option value="choice">Multiple choice</option>
                    </select>
                    <select className="admin-input" value={q.audience} onChange={(e) => setQuestion(i, { audience: e.target.value as CustomQuestion["audience"] })}>
                      <option value="accepted">Asked to guests who accept</option>
                      <option value="all">Asked to everyone</option>
                    </select>
                    {q.type === "choice" && (
                      <input
                        className="admin-input sm:col-span-2"
                        value={(q.options ?? []).join(", ")}
                        onChange={(e) => setQuestion(i, { options: e.target.value.split(",").map((o) => o.trim()).filter(Boolean) })}
                        placeholder="Options, separated by commas"
                      />
                    )}
                  </div>
                  <div className="mt-3 flex items-center justify-between">
                    <label className="flex items-center gap-2 text-sm text-ink-soft">
                      <input type="checkbox" checked={!!q.required} onChange={(e) => setQuestion(i, { required: e.target.checked })} className="accent-[var(--accent)]" />
                      Required
                    </label>
                    <button
                      className="text-xs text-[#9a3a2a] hover:underline"
                      onClick={() => set("custom_questions", s.custom_questions.filter((_, j) => j !== i))}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
              {s.custom_questions.length < 10 && (
                <Button
                  size="sm"
                  onClick={() =>
                    set("custom_questions", [
                      ...s.custom_questions,
                      { id: `q_${Date.now().toString(36)}`, label: "", type: "text", audience: "accepted" },
                    ])
                  }
                >
                  + Add a question
                </Button>
              )}
            </div>
          </div>
        </Section>

        <Section title="Look & feel" id="experience">
          <div className="sm:col-span-2">
            <p className="admin-label">Accent colour</p>
            <div className="flex flex-wrap gap-2">
              {ACCENTS.map((a) => (
                <Swatch key={a.id} active={s.theme_accent === a.id} color={a.color} label={a.label} onClick={() => set("theme_accent", a.id)} />
              ))}
            </div>
          </div>
          <div className="sm:col-span-2">
            <p className="admin-label">Paper</p>
            <div className="flex flex-wrap gap-2">
              {PAPERS.map((p) => (
                <Swatch key={p.id} active={s.theme_paper === p.id} color={p.color} label={p.label} onClick={() => set("theme_paper", p.id)} />
              ))}
            </div>
          </div>
          <Toggle checked={s.show_countdown} onChange={(v) => set("show_countdown", v)} label="Show the countdown" />
          <Toggle checked={s.guestbook_enabled} onChange={(v) => set("guestbook_enabled", v)} label="Guestbook on invitations" />
          <Toggle
            checked={s.guestbook_public}
            onChange={(v) => set("guestbook_public", v)}
            label="Show approved guestbook messages to all guests"
          />
        </Section>

        <Section title="Sound & music" id="sound">
          <p className="-mt-2 text-sm leading-relaxed text-ink-soft sm:col-span-2">
            Choose the music guests hear under the invitation: listen with ▶ and pick one. Nothing plays until the guest
            touches the screen, and they can mute it or change the volume at any time. The effects (seal, paper, chimes)
            are separate.
          </p>
          <Toggle checked={s.music_enabled} onChange={(v) => set("music_enabled", v)} label="Background music" />
          <Toggle
            checked={s.sound_default !== "off"}
            onChange={(v) => set("sound_default", v ? "on" : "off")}
            label="Sound on by default"
          />
          <div className="sm:col-span-2">
            <MusicPicker value={s.music_url} onChange={(v) => set("music_url", v)} disabled={!s.music_enabled} />
          </div>
        </Section>
      </div>

      {dirty && (
        <div className="fixed inset-x-0 bottom-5 z-40 flex justify-center px-4">
          <div className="flex items-center gap-4 rounded-full bg-ink py-2 pr-2 pl-5 text-sm text-paper shadow-2xl">
            Unsaved changes
            <Button variant="primary" size="sm" onClick={save} disabled={pending}>
              {pending ? "Saving…" : "Save"}
            </Button>
          </div>
        </div>
      )}
    </>
  );
}

function Section({ title, hint, id, children }: { title: string; hint?: string; id?: string; children: React.ReactNode }) {
  return (
    <Card className="scroll-mt-24 p-6 sm:p-8">
      <div id={id} className="mb-6">
        <h2 className="font-serif text-2xl text-ink">{title}</h2>
        {hint && <p className="mt-1 max-w-2xl text-sm text-taupe">{hint}</p>}
      </div>
      <div className="grid gap-5 sm:grid-cols-2">{children}</div>
    </Card>
  );
}

function Field({ label, wide, children }: { label: string; wide?: boolean; children: React.ReactNode }) {
  return (
    <label className={wide ? "sm:col-span-2" : ""}>
      <span className="admin-label">{label}</span>
      {children}
    </label>
  );
}

function Toggle({ checked, onChange, label, wide }: { checked: boolean; onChange: (v: boolean) => void; label: string; wide?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`flex items-center gap-3 text-left text-sm text-ink ${wide ? "sm:col-span-2" : ""}`}
    >
      <span className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${checked ? "bg-accent" : "bg-[#d8cfbd]"}`}>
        <span className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${checked ? "translate-x-5" : ""}`} />
      </span>
      {label}
    </button>
  );
}

function Swatch({ active, color, label, onClick }: { active: boolean; color: string; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`flex items-center gap-2.5 rounded-full border py-1.5 pr-4 pl-1.5 text-sm transition ${
        active ? "border-ink bg-[#f7f4ed] text-ink" : "border-[#e3dbcb] text-ink-soft hover:border-gold"
      }`}
    >
      <span className="h-6 w-6 rounded-full border border-black/10" style={{ background: color }} />
      {label}
    </button>
  );
}

/** Pick the soundtrack, with a preview player for each choice. */
function MusicPicker({ value, onChange, disabled }: { value: string | null; onChange: (v: string | null) => void; disabled: boolean }) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState<string | null>(null);
  const isTrack = (v: string | null) => !v || TRACKS.some((t) => t.src === v);
  const selected = value === SCORE ? SCORE : isTrack(value) ? value || DEFAULT_TRACK.src : "custom";
  const [custom, setCustom] = useState(selected === "custom" ? (value ?? "") : "");

  useEffect(() => () => audio.current?.pause(), []);

  const preview = (src: string) => {
    if (!audio.current) audio.current = new Audio();
    const el = audio.current;
    if (playing === src) {
      el.pause();
      setPlaying(null);
      return;
    }
    el.src = src;
    el.currentTime = 0;
    el.volume = 0.8;
    el.onended = () => setPlaying(null);
    void el.play().then(() => setPlaying(src)).catch(() => setPlaying(null));
  };

  const fmt = (n: number) => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, "0")}`;
  const row = (active: boolean) =>
    `flex items-center gap-3 rounded-xl border px-3 py-2.5 transition-colors ${
      active ? "border-accent bg-accent/[0.05]" : "border-[#e3dbcb] hover:border-[#c5a66d]"
    }`;

  return (
    <fieldset className={disabled ? "pointer-events-none opacity-50" : ""} role="radiogroup" aria-label="Music">
      <legend className="mb-3 text-[0.68rem] tracking-[0.18em] text-taupe uppercase">Music</legend>
      <ul className="grid gap-2 sm:grid-cols-2">
        {TRACKS.map((t) => (
          <li key={t.id} className={row(selected === t.src)}>
            <button
              type="button"
              onClick={() => preview(t.src)}
              aria-label={playing === t.src ? `Pause ${t.title}` : `Listen to ${t.title}`}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#d9cfbd] text-accent hover:border-accent"
            >
              {playing === t.src ? (
                <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden>
                  <rect x="2" y="1.5" width="3" height="9" fill="currentColor" />
                  <rect x="7" y="1.5" width="3" height="9" fill="currentColor" />
                </svg>
              ) : (
                <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden>
                  <path d="M3 1.5 L10.5 6 L3 10.5 Z" fill="currentColor" />
                </svg>
              )}
            </button>
            <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm text-ink">
                  {t.title}
                  {t.id === DEFAULT_TRACK.id && <span className="ml-2 text-xs text-taupe">default</span>}
                </span>
                <span className="block truncate text-xs text-taupe">
                  {t.mood} · {fmt(t.seconds)}
                </span>
              </span>
              <input
                type="radio"
                name="music"
                className="h-4 w-4 accent-[#34483b]"
                checked={selected === t.src}
                onChange={() => onChange(t.src)}
              />
            </label>
          </li>
        ))}
        <li className={row(selected === SCORE)}>
          <label className="flex flex-1 cursor-pointer items-center gap-3 pl-1">
            <span className="flex-1">
              <span className="block text-sm text-ink">Generated score</span>
              <span className="block text-xs text-taupe">Synthesised in the browser, no file</span>
            </span>
            <input type="radio" name="music" className="h-4 w-4 accent-[#34483b]" checked={selected === SCORE} onChange={() => onChange(SCORE)} />
          </label>
        </li>
        <li className={`${row(selected === "custom")} sm:col-span-2`}>
          <label className="flex flex-1 items-center gap-3 pl-1">
            <span className="shrink-0 text-sm text-ink">Your own track</span>
            <input
              className="admin-input flex-1"
              value={custom}
              placeholder="https://… or /audio/our-song.mp3"
              onChange={(e) => {
                setCustom(e.target.value);
                onChange(e.target.value || null);
              }}
            />
            <input
              type="radio"
              name="music"
              className="h-4 w-4 accent-[#34483b]"
              checked={selected === "custom"}
              onChange={() => custom && onChange(custom)}
            />
          </label>
        </li>
      </ul>
      <p className="mt-2 text-xs text-taupe">
        The bundled tracks come from Pixabay (free licence, no credit needed); Pixabay marks most of them as AI-generated.
        For your own track, use one you have the rights to share.
      </p>
    </fieldset>
  );
}
