"use client";

import { useState, useTransition } from "react";
import { saveSettings } from "@/app/admin/actions";
import { DEFAULT_MESSAGE_EN, DEFAULT_MESSAGE_FR } from "@/lib/config";
import type { CustomQuestion, ThemeAccent, ThemePaper, WeddingSettings } from "@/lib/types";
import { Button, Card, PageHeader, useToast } from "./ui";

const ACCENTS: { id: ThemeAccent; label: string; color: string }[] = [
  { id: "bordeaux", label: "Bordeaux", color: "#5c1a2b" },
  { id: "or", label: "Old gold", color: "#7d5f2e" },
  { id: "nuit", label: "Midnight", color: "#1f2a44" },
  { id: "noir", label: "Ink", color: "#2b2324" },
];
const PAPERS: { id: ThemePaper; label: string; color: string }[] = [
  { id: "ivory", label: "Ivory", color: "#faf6ef" },
  { id: "champagne", label: "Champagne", color: "#f6eee0" },
  { id: "blanc", label: "Cotton white", color: "#fdfcf9" },
];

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
                <div key={q.id} className="rounded-xl border border-[#ebe3d4] bg-[#fbf8f2] p-4">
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
                      className="text-xs text-[#9b2c2c] hover:underline"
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
          <Field label="Background music (MP3 link, optional)" wide>
            <input className="admin-input" {...text("music_url")} placeholder="https://… or /audio/our-song.mp3" />
            <span className="mt-1.5 block text-xs text-taupe">Never plays automatically — guests tap a discreet button. Use a track you have the rights to share.</span>
          </Field>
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
      <span className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${checked ? "bg-accent" : "bg-[#ddd5c7]"}`}>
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
        active ? "border-ink bg-[#fbf8f2] text-ink" : "border-[#e4dccd] text-ink-soft hover:border-gold"
      }`}
    >
      <span className="h-6 w-6 rounded-full border border-black/10" style={{ background: color }} />
      {label}
    </button>
  );
}
