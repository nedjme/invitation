"use server";

import { z } from "zod";
import { repo } from "@/lib/data";
import { isRsvpOpen, publicRsvp } from "@/lib/invitation-view";
import { looksLikeToken } from "@/lib/tokens";
import type { PublicGuest } from "@/lib/types";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((v) => (v ? v : null));

const RsvpSchema = z.object({
  status: z.enum(["accepted", "declined"]),
  attendees: z.number().int().min(1).max(20).nullish(),
  accommodation: z.enum(["needed", "arranged", "unsure"]).nullish(),
  dietary: optionalText(500),
  message: optionalText(2000),
  answers: z.record(z.string().max(64), z.string().trim().max(1000)).default({}),
});

export type RsvpResult =
  | { ok: true; rsvp: PublicGuest["rsvp"] }
  | { ok: false; error: "invalid" | "closed" | "generic" };

async function guestFor(token: string) {
  if (typeof token !== "string" || !looksLikeToken(token)) return null;
  return repo().getGuestByToken(token);
}

/** Called once per browser session, when the guest actually opens the envelope. */
export async function markOpened(token: string, preview: boolean): Promise<void> {
  if (preview) return;
  try {
    const guest = await guestFor(token);
    if (guest) await repo().recordOpen(guest.id);
  } catch (e) {
    console.error("markOpened failed", e);
  }
}

export async function submitRsvp(token: string, input: unknown): Promise<RsvpResult> {
  try {
    const guest = await guestFor(token);
    if (!guest) return { ok: false, error: "invalid" };

    const settings = await repo().getSettings();
    if (!isRsvpOpen(settings)) return { ok: false, error: "closed" };

    const parsed = RsvpSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "invalid" };
    const data = parsed.data;

    const accepted = data.status === "accepted";
    if (accepted && !data.accommodation) return { ok: false, error: "invalid" };

    // Only keep answers to questions that exist and apply to this reply.
    const answers: Record<string, string> = {};
    for (const q of settings.custom_questions) {
      if (q.audience === "accepted" && !accepted) continue;
      const v = data.answers[q.id]?.trim();
      if (v) answers[q.id] = v;
      else if (q.required) return { ok: false, error: "invalid" };
    }

    const isUpdate = guest.rsvp_status !== "pending";
    const saved = await repo().saveRsvp(guest.id, {
      status: data.status,
      attendees: accepted
        ? Math.min(Math.max(data.attendees ?? 1, 1), guest.max_attendees)
        : 0,
      accommodation: accepted ? (data.accommodation ?? null) : null,
      dietary: accepted ? data.dietary : null,
      message: data.message,
      answers,
    });
    await repo().addEvent(
      guest.id,
      isUpdate ? "rsvp_updated" : accepted ? "rsvp_accepted" : "rsvp_declined",
    );
    return { ok: true, rsvp: publicRsvp(saved) };
  } catch (e) {
    console.error("submitRsvp failed", e);
    return { ok: false, error: "generic" };
  }
}

const GuestbookSchema = z.object({
  name: z.string().trim().min(1).max(120),
  message: z.string().trim().min(1).max(1500),
});

const GUESTBOOK_LIMIT_PER_GUEST = 5;

export async function signGuestbook(
  token: string,
  input: unknown,
): Promise<{ ok: boolean }> {
  try {
    const guest = await guestFor(token);
    if (!guest) return { ok: false };
    const settings = await repo().getSettings();
    if (!settings.guestbook_enabled) return { ok: false };
    const parsed = GuestbookSchema.safeParse(input);
    if (!parsed.success) return { ok: false };
    if ((await repo().countGuestbookByGuest(guest.id)) >= GUESTBOOK_LIMIT_PER_GUEST) {
      return { ok: false };
    }
    await repo().addGuestbookEntry({
      guest_id: guest.id,
      author_name: parsed.data.name,
      message: parsed.data.message,
    });
    await repo().addEvent(guest.id, "guestbook");
    return { ok: true };
  } catch (e) {
    console.error("signGuestbook failed", e);
    return { ok: false };
  }
}
