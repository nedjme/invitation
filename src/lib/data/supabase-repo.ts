import "server-only";
import { createServiceClient } from "../supabase/server";
import { normaliseAccent, normalisePaper } from "../theme";
import { DEFAULT_SETTINGS } from "../config";
import type { Repo } from "./repo";
import type { Guest, GuestbookEntry, InvitationEvent, Photo, WeddingSettings } from "../types";

// Private bucket; guests only ever receive short-lived signed URLs.
const BUCKET = "wedding-photos";
const FOLDER = "gallery";
const SIGNED_URL_TTL = 60 * 60 * 24;

async function ensureBucket() {
  const db = createServiceClient();
  const { data } = await db.storage.getBucket(BUCKET);
  if (data) return;
  const { error } = await db.storage.createBucket(BUCKET, {
    public: false,
    fileSizeLimit: "8MB",
    allowedMimeTypes: ["image/jpeg", "image/png", "image/webp"],
  });
  if (error && !/already exists/i.test(error.message)) throw new Error(error.message);
}

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(`Database error: ${res.error.message}`);
  return res.data;
}

function normaliseSettings(row: Record<string, unknown> | null): WeddingSettings {
  if (!row) return DEFAULT_SETTINGS;
  const s = { ...DEFAULT_SETTINGS, ...row } as WeddingSettings;
  s.ceremony_time = String(s.ceremony_time).slice(0, 5);
  s.custom_questions = Array.isArray(s.custom_questions) ? s.custom_questions : [];
  s.theme_accent = normaliseAccent(s.theme_accent);
  s.theme_paper = normalisePaper(s.theme_paper);
  s.music_enabled = s.music_enabled !== false;
  s.sound_default = s.sound_default === "off" ? "off" : "on";
  return s;
}

export const supabaseRepo: Repo = {
  async getSettings() {
    const db = createServiceClient();
    const row = check(await db.from("wedding_settings").select("*").eq("id", 1).maybeSingle());
    return normaliseSettings(row);
  },

  async updateSettings(patch) {
    const db = createServiceClient();
    const res = await db.from("wedding_settings").upsert({ id: 1, ...patch });
    // Before migration 0003 is run the sound columns don't exist yet: save
    // everything else rather than failing the whole form.
    if (res.error && /music_enabled|sound_default/.test(res.error.message)) {
      console.warn("Run supabase/migrations/0003_sound.sql to store sound settings.");
      const { music_enabled: _m, sound_default: _s, ...rest } = patch;
      check(await db.from("wedding_settings").upsert({ id: 1, ...rest }));
      return;
    }
    check(res);
  },

  async listGuests() {
    const db = createServiceClient();
    return check(
      await db.from("guests").select("*").order("created_at", { ascending: false }),
    ) as Guest[];
  },

  async getGuest(id) {
    const db = createServiceClient();
    return check(await db.from("guests").select("*").eq("id", id).maybeSingle()) as Guest | null;
  },

  async getGuestByToken(token) {
    const db = createServiceClient();
    return check(
      await db
        .from("guests")
        .select("*")
        .eq("invite_token", token)
        .eq("invite_status", "active")
        .maybeSingle(),
    ) as Guest | null;
  },

  async createGuests(inputs) {
    const db = createServiceClient();
    return check(await db.from("guests").insert(inputs).select("*")) as Guest[];
  },

  async updateGuest(id, patch) {
    const db = createServiceClient();
    check(await db.from("guests").update(patch).eq("id", id));
  },

  async deleteGuests(ids) {
    const db = createServiceClient();
    check(await db.from("guests").delete().in("id", ids));
  },

  async setInvite(id, token, status) {
    const db = createServiceClient();
    check(
      await db
        .from("guests")
        .update({
          invite_token: token,
          invite_status: status,
          ...(token ? { invite_generated_at: new Date().toISOString() } : {}),
        })
        .eq("id", id),
    );
  },

  async resetRsvp(id) {
    const db = createServiceClient();
    check(
      await db
        .from("guests")
        .update({
          rsvp_status: "pending",
          attendees: null,
          accommodation: null,
          dietary: null,
          message: null,
          rsvp_answers: {},
          responded_at: null,
          rsvp_updated_at: null,
        })
        .eq("id", id),
    );
  },

  async recordOpen(guestId) {
    const db = createServiceClient();
    check(await db.rpc("record_invitation_open", { p_guest_id: guestId }));
  },

  async saveRsvp(guestId, rsvp) {
    const db = createServiceClient();
    const current = check(
      await db.from("guests").select("responded_at, rsvp_revision").eq("id", guestId).single(),
    ) as { responded_at: string | null; rsvp_revision: number };
    const now = new Date().toISOString();
    return check(
      await db
        .from("guests")
        .update({
          rsvp_status: rsvp.status,
          attendees: rsvp.attendees,
          accommodation: rsvp.accommodation,
          dietary: rsvp.dietary,
          message: rsvp.message,
          rsvp_answers: rsvp.answers,
          responded_at: current.responded_at ?? now,
          rsvp_updated_at: now,
          rsvp_revision: (current.rsvp_revision ?? 0) + 1,
        })
        .eq("id", guestId)
        .select("*")
        .single(),
    ) as Guest;
  },

  async addEvent(guestId, kind) {
    const db = createServiceClient();
    check(await db.from("invitation_events").insert({ guest_id: guestId, kind }));
  },

  async listEvents(limit) {
    const db = createServiceClient();
    return check(
      await db
        .from("invitation_events")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(limit),
    ) as InvitationEvent[];
  },

  async listGuestbook(opts) {
    const db = createServiceClient();
    let q = db.from("guestbook_entries").select("*").order("created_at", { ascending: false });
    if (opts?.status) q = q.eq("status", opts.status);
    return check(await q) as GuestbookEntry[];
  },

  async countGuestbookByGuest(guestId) {
    const db = createServiceClient();
    const res = await db
      .from("guestbook_entries")
      .select("id", { count: "exact", head: true })
      .eq("guest_id", guestId);
    if (res.error) throw new Error(res.error.message);
    return res.count ?? 0;
  },

  async addGuestbookEntry(e) {
    const db = createServiceClient();
    check(await db.from("guestbook_entries").insert(e));
  },

  async setGuestbookStatus(id, status) {
    const db = createServiceClient();
    check(await db.from("guestbook_entries").update({ status }).eq("id", id));
  },

  async deleteGuestbookEntry(id) {
    const db = createServiceClient();
    check(await db.from("guestbook_entries").delete().eq("id", id));
  },

  async listPhotos() {
    const db = createServiceClient();
    const { data, error } = await db.storage.from(BUCKET).list(FOLDER, {
      limit: 100,
      sortBy: { column: "name", order: "asc" },
    });
    if (error) {
      if (/not found/i.test(error.message)) return [];
      throw new Error(error.message);
    }
    const files = (data ?? []).filter((f) => f.id && !f.name.startsWith("."));
    if (files.length === 0) return [];
    const paths = files.map((f) => `${FOLDER}/${f.name}`);
    const signed = await db.storage.from(BUCKET).createSignedUrls(paths, SIGNED_URL_TTL);
    if (signed.error) throw new Error(signed.error.message);
    return files.flatMap((f, i): Photo[] => {
      const url = signed.data?.[i]?.signedUrl;
      return url ? [{ id: paths[i], url, created_at: f.created_at ?? "" }] : [];
    });
  },

  async addPhoto(bytes, contentType) {
    await ensureBucket();
    const db = createServiceClient();
    const ext = contentType === "image/png" ? "png" : contentType === "image/webp" ? "webp" : "jpg";
    const name = `${FOLDER}/${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
    const { error } = await db.storage.from(BUCKET).upload(name, bytes, { contentType, upsert: false });
    if (error) throw new Error(error.message);
  },

  async deletePhoto(id) {
    const db = createServiceClient();
    const { error } = await db.storage.from(BUCKET).remove([id]);
    if (error) throw new Error(error.message);
  },

  async isAdminEmail(email) {
    const db = createServiceClient();
    const row = check(
      await db.from("admin_users").select("email").eq("email", email.toLowerCase()).maybeSingle(),
    );
    return Boolean(row);
  },
};
