"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { assertAdmin, getAdmin } from "@/lib/auth";
import { isDemoMode } from "@/lib/config";
import { repo } from "@/lib/data";
import { createAuthClient } from "@/lib/supabase/server";
import { ACCENT_IDS, PAPER_IDS } from "@/lib/theme";
import { generateInviteToken } from "@/lib/tokens";
import type { CustomQuestion, GuestbookStatus, GuestInput, WeddingSettings } from "@/lib/types";

export type ActionResult = { ok: true; message?: string } | { ok: false; error: string };

const done = (message?: string): ActionResult => {
  revalidatePath("/admin", "layout");
  return { ok: true, message };
};

const fail = (e: unknown): ActionResult => {
  console.error(e);
  return { ok: false, error: e instanceof Error ? e.message : "Something went wrong" };
};

const nullable = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((v) => (v ? v : null));

const GuestSchema = z.object({
  first_name: z.string().trim().min(1, "First name is required").max(80),
  last_name: z.string().trim().max(80).default(""),
  greeting_name: nullable(120),
  email: z
    .string()
    .trim()
    .max(200)
    .nullish()
    .transform((v) => (v ? v : null))
    .refine((v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "Invalid e-mail address"),
  phone: nullable(40),
  max_attendees: z.coerce.number().int().min(1).max(20),
  language: z.enum(["en", "fr"]).default("en"),
  notes: nullable(2000),
});

function firstError(e: z.ZodError) {
  return e.issues[0]?.message ?? "Invalid data";
}

// ── Guests ──────────────────────────────────────────────────────────────────

export async function createGuest(input: unknown, withLink: boolean): Promise<ActionResult> {
  try {
    await assertAdmin();
    const parsed = GuestSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
    const [g] = await repo().createGuests([parsed.data as GuestInput]);
    if (withLink && g) await issueLink(g.id);
    return done(`${g.first_name} added`);
  } catch (e) {
    return fail(e);
  }
}

/**
 * Bulk add: one guest per line —
 *   First Last, max attendees, phone, email
 * Only the name is required.
 */
export async function bulkCreateGuests(
  text: string,
  defaults: { language: "en" | "fr"; withLinks: boolean },
): Promise<ActionResult> {
  try {
    await assertAdmin();
    const lines = String(text)
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, 500);
    if (!lines.length) return { ok: false, error: "Nothing to import" };

    const inputs: GuestInput[] = [];
    for (const [i, line] of lines.entries()) {
      const [name = "", max = "", phone = "", email = ""] = line.split(/[,;\t]/).map((s) => s.trim());
      const parts = name.split(/\s+/);
      const first = parts.length > 1 ? parts.slice(0, -1).join(" ") : parts[0];
      const last = parts.length > 1 ? parts[parts.length - 1] : "";
      const parsed = GuestSchema.safeParse({
        first_name: first,
        last_name: last,
        max_attendees: max || 1,
        phone,
        email,
        language: defaults.language,
      });
      if (!parsed.success) return { ok: false, error: `Line ${i + 1}: ${firstError(parsed.error)}` };
      inputs.push(parsed.data as GuestInput);
    }
    const created = await repo().createGuests(inputs);
    if (defaults.withLinks) for (const g of created) await issueLink(g.id);
    return done(`${created.length} guest${created.length > 1 ? "s" : ""} added`);
  } catch (e) {
    return fail(e);
  }
}

export async function updateGuest(id: string, input: unknown): Promise<ActionResult> {
  try {
    await assertAdmin();
    const parsed = GuestSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
    const existing = await repo().getGuest(id);
    if (!existing) return { ok: false, error: "Guest not found" };
    if (existing.attendees && parsed.data.max_attendees < existing.attendees) {
      return {
        ok: false,
        error: `This guest already confirmed ${existing.attendees} people — reset their reply first or keep the limit at ${existing.attendees}+.`,
      };
    }
    await repo().updateGuest(id, parsed.data as GuestInput);
    return done("Saved");
  } catch (e) {
    return fail(e);
  }
}

export async function deleteGuests(ids: string[]): Promise<ActionResult> {
  try {
    await assertAdmin();
    const clean = z.array(z.string().uuid()).min(1).parse(ids);
    await repo().deleteGuests(clean);
    return done(`${clean.length} guest${clean.length > 1 ? "s" : ""} deleted`);
  } catch (e) {
    return fail(e);
  }
}

export async function resetRsvp(id: string): Promise<ActionResult> {
  try {
    await assertAdmin();
    await repo().resetRsvp(z.string().uuid().parse(id));
    return done("Reply reset to pending");
  } catch (e) {
    return fail(e);
  }
}

// ── Invitation links ────────────────────────────────────────────────────────

async function issueLink(id: string) {
  await repo().setInvite(id, generateInviteToken(), "active");
  await repo().addEvent(id, "link_generated");
}

/** Generates links for guests that don't have an active one. */
export async function generateLinks(ids: string[]): Promise<ActionResult> {
  try {
    await assertAdmin();
    const clean = z.array(z.string().uuid()).min(1).parse(ids);
    const guests = await repo().listGuests();
    let n = 0;
    for (const g of guests) {
      if (clean.includes(g.id) && g.invite_status !== "active") {
        await issueLink(g.id);
        n++;
      }
    }
    return done(n ? `${n} invitation link${n > 1 ? "s" : ""} generated` : "Every selected guest already has a link");
  } catch (e) {
    return fail(e);
  }
}

/** Replaces the link: the old URL stops working immediately. */
export async function regenerateLink(id: string): Promise<ActionResult> {
  try {
    await assertAdmin();
    await issueLink(z.string().uuid().parse(id));
    return done("New link generated — the previous one no longer works");
  } catch (e) {
    return fail(e);
  }
}

export async function revokeLink(id: string): Promise<ActionResult> {
  try {
    await assertAdmin();
    const clean = z.string().uuid().parse(id);
    await repo().setInvite(clean, null, "revoked");
    await repo().addEvent(clean, "link_revoked");
    return done("Link revoked");
  } catch (e) {
    return fail(e);
  }
}

// ── Guestbook ───────────────────────────────────────────────────────────────

export async function moderateGuestbook(id: string, status: GuestbookStatus | "delete"): Promise<ActionResult> {
  try {
    await assertAdmin();
    const clean = z.string().uuid().parse(id);
    if (status === "delete") await repo().deleteGuestbookEntry(clean);
    else await repo().setGuestbookStatus(clean, z.enum(["pending", "approved", "hidden"]).parse(status));
    return done();
  } catch (e) {
    return fail(e);
  }
}

// ── Photos ──────────────────────────────────────────────────────────────────

const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const MAX_PHOTOS = 12;

/** Trust the bytes, not the declared type. */
function sniffImage(b: Uint8Array): "image/jpeg" | "image/png" | "image/webp" | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  const ascii = (from: number, to: number) => String.fromCharCode(...b.subarray(from, to));
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  return null;
}

export async function uploadPhoto(form: FormData): Promise<ActionResult> {
  try {
    await assertAdmin();
    const file = form.get("photo");
    if (!(file instanceof File)) throw new Error("No photo received.");
    if (file.size === 0 || file.size > MAX_PHOTO_BYTES) throw new Error("Photos must be under 5 MB.");
    if ((await repo().listPhotos()).length >= MAX_PHOTOS) throw new Error(`The gallery holds up to ${MAX_PHOTOS} photos.`);
    const bytes = new Uint8Array(await file.arrayBuffer());
    const type = sniffImage(bytes);
    if (!type) throw new Error("Only JPEG, PNG or WebP images can be added.");
    await repo().addPhoto(bytes, type);
    return done();
  } catch (e) {
    return fail(e);
  }
}

export async function deletePhoto(id: string): Promise<ActionResult> {
  try {
    await assertAdmin();
    const clean = z
      .string()
      .regex(/^(gallery\/[A-Za-z0-9_-]+\.(jpg|png|webp)|[0-9a-f-]{36})$/)
      .parse(id);
    await repo().deletePhoto(clean);
    return done();
  } catch (e) {
    return fail(e);
  }
}

// ── Settings ────────────────────────────────────────────────────────────────

const url = z
  .string()
  .trim()
  .max(1000)
  .nullish()
  .transform((v) => (v ? v : null))
  .refine((v) => !v || v === "score" || /^https?:\/\//i.test(v) || v.startsWith("/"), "Links must start with https://");

const QuestionSchema = z.object({
  id: z.string().trim().min(1).max(64),
  label: z.string().trim().min(1, "Every question needs a label").max(300),
  label_fr: z.string().trim().max(300).optional(),
  type: z.enum(["text", "yesno", "choice"]),
  options: z.array(z.string().trim().min(1).max(120)).max(12).optional(),
  required: z.boolean().optional(),
  audience: z.enum(["accepted", "all"]),
});

const SettingsSchema = z.object({
  partner_one: z.string().trim().min(1).max(120),
  partner_two: z.string().trim().min(1).max(120),
  wedding_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date"),
  ceremony_time: z.string().regex(/^\d{2}:\d{2}$/, "Invalid time"),
  timezone: z
    .string()
    .trim()
    .refine((tz) => {
      try {
        new Intl.DateTimeFormat("en", { timeZone: tz });
        return true;
      } catch {
        return false;
      }
    }, "Unknown time zone"),
  venue_name: z.string().trim().min(1).max(200),
  venue_address: z.string().trim().min(1).max(300),
  venue_maps_url: z.string().trim().url("Venue map link must be a URL"),
  restaurant_published: z.boolean(),
  restaurant_name: nullable(200),
  restaurant_address: nullable(300),
  restaurant_maps_url: url,
  restaurant_time: nullable(60),
  invitation_message: nullable(4000),
  invitation_message_fr: nullable(4000),
  closing_message: nullable(1000),
  closing_message_fr: nullable(1000),
  dress_code: nullable(300),
  dress_code_fr: nullable(300),
  rsvp_open: z.boolean(),
  rsvp_deadline: z
    .string()
    .nullish()
    .transform((v) => (v ? v : null))
    .refine((v) => !v || /^\d{4}-\d{2}-\d{2}$/.test(v), "Invalid deadline"),
  custom_questions: z.array(QuestionSchema).max(10),
  theme_accent: z.enum(ACCENT_IDS),
  theme_paper: z.enum(PAPER_IDS),
  show_countdown: z.boolean(),
  music_url: url,
  music_enabled: z.boolean(),
  sound_default: z.enum(["on", "off"]),
  guestbook_enabled: z.boolean(),
  guestbook_public: z.boolean(),
});

export async function saveSettings(input: unknown): Promise<ActionResult> {
  try {
    await assertAdmin();
    const parsed = SettingsSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
    const s = parsed.data;
    if (s.restaurant_published && !s.restaurant_name) {
      return { ok: false, error: "Add the restaurant's name before publishing it" };
    }
    const questions: CustomQuestion[] = s.custom_questions.map((q) => ({
      ...q,
      options: q.type === "choice" ? (q.options ?? []) : undefined,
    }));
    if (questions.some((q) => q.type === "choice" && !q.options?.length)) {
      return { ok: false, error: "Multiple-choice questions need at least one option" };
    }
    await repo().updateSettings({ ...s, custom_questions: questions } as Partial<WeddingSettings>);
    revalidatePath("/invitation", "layout");
    return done("Settings saved");
  } catch (e) {
    return fail(e);
  }
}

// ── Session ─────────────────────────────────────────────────────────────────

/** Used right after sign-in to tell "wrong password" from "not an administrator". */
export async function isCurrentUserAdmin(): Promise<boolean> {
  return Boolean(await getAdmin());
}

export async function signOut() {
  if (!isDemoMode()) {
    const supabase = await createAuthClient();
    await supabase.auth.signOut();
  }
  redirect("/admin/login");
}
