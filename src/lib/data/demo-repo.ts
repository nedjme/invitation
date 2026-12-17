import "server-only";
import { randomUUID } from "node:crypto";
import { DEFAULT_SETTINGS } from "../config";
import type { Repo } from "./repo";
import type { Guest, GuestbookEntry, InvitationEvent, Photo, WeddingSettings } from "../types";

/**
 * In-memory store used in demo mode (no Supabase configured). Data lives for
 * the lifetime of the server process and is seeded with a few sample guests so
 * every screen can be explored immediately.
 */
interface Store {
  settings: WeddingSettings;
  guests: Guest[];
  events: InvitationEvent[];
  guestbook: GuestbookEntry[];
  photos: Photo[];
  seq: number;
}

const ago = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();

function guest(partial: Partial<Guest> & Pick<Guest, "first_name" | "last_name">): Guest {
  const created = partial.created_at ?? ago(240);
  return {
    id: randomUUID(),
    greeting_name: null,
    email: null,
    phone: null,
    max_attendees: 1,
    language: "en",
    notes: null,
    invite_token: null,
    invite_status: "not_generated",
    invite_generated_at: null,
    open_count: 0,
    first_opened_at: null,
    last_opened_at: null,
    rsvp_status: "pending",
    attendees: null,
    accommodation: null,
    dietary: null,
    message: null,
    rsvp_answers: {},
    responded_at: null,
    rsvp_updated_at: null,
    rsvp_revision: 0,
    created_at: created,
    updated_at: created,
    ...partial,
  };
}

function seed(): Store {
  const guests: Guest[] = [
    guest({
      first_name: "Camille",
      last_name: "Moreau",
      email: "camille@example.com",
      phone: "+33 6 12 34 56 78",
      language: "fr",
      max_attendees: 2,
      greeting_name: "Camille & Julien",
      invite_token: "demo-camille-0f3a9c2e7b",
      invite_status: "active",
      invite_generated_at: ago(200),
      open_count: 3,
      first_opened_at: ago(150),
      last_opened_at: ago(20),
      rsvp_status: "accepted",
      attendees: 2,
      accommodation: "needed",
      dietary: "Julien is vegetarian",
      message: "Nous sommes tellement heureux pour vous deux ! On ne manquerait ça pour rien au monde.",
      responded_at: ago(148),
      rsvp_updated_at: ago(148),
      rsvp_revision: 1,
    }),
    guest({
      first_name: "Sarah",
      last_name: "Benali",
      phone: "06 98 76 54 32",
      max_attendees: 1,
      invite_token: "demo-sarah-6d1e8b4a20",
      invite_status: "active",
      invite_generated_at: ago(190),
      open_count: 1,
      first_opened_at: ago(60),
      last_opened_at: ago(60),
    }),
    guest({
      first_name: "Thomas",
      last_name: "Lefèvre",
      email: "thomas@example.com",
      max_attendees: 3,
      invite_token: "demo-thomas-a83c51f9d7",
      invite_status: "active",
      invite_generated_at: ago(180),
      open_count: 2,
      first_opened_at: ago(100),
      last_opened_at: ago(90),
      rsvp_status: "declined",
      attendees: 0,
      message: "We'll be abroad that week — sending all our love from Lisbon.",
      responded_at: ago(95),
      rsvp_updated_at: ago(95),
      rsvp_revision: 1,
    }),
    guest({
      first_name: "Yasmine",
      last_name: "Haddad",
      language: "fr",
      max_attendees: 2,
      invite_token: "demo-yasmine-27e9f0c4b1",
      invite_status: "active",
      invite_generated_at: ago(170),
      open_count: 1,
      first_opened_at: ago(30),
      last_opened_at: ago(30),
      rsvp_status: "accepted",
      attendees: 1,
      accommodation: "unsure",
      responded_at: ago(29),
      rsvp_updated_at: ago(29),
      rsvp_revision: 1,
    }),
    guest({
      first_name: "Marc",
      last_name: "Dubois",
      max_attendees: 2,
      notes: "Ask about his train times",
    }),
  ];

  const events: InvitationEvent[] = [];
  let seq = 0;
  for (const g of guests) {
    if (g.invite_generated_at) events.push({ id: ++seq, guest_id: g.id, kind: "link_generated", created_at: g.invite_generated_at });
    if (g.first_opened_at) events.push({ id: ++seq, guest_id: g.id, kind: "opened", created_at: g.first_opened_at });
    if (g.responded_at)
      events.push({
        id: ++seq,
        guest_id: g.id,
        kind: g.rsvp_status === "accepted" ? "rsvp_accepted" : "rsvp_declined",
        created_at: g.responded_at,
      });
  }
  events.sort((a, b) => b.created_at.localeCompare(a.created_at));

  return {
    settings: { ...DEFAULT_SETTINGS, guestbook_public: true },
    guests,
    events,
    guestbook: [
      {
        id: randomUUID(),
        guest_id: guests[0].id,
        author_name: "Camille & Julien",
        message: "À l'amour, à la vie, et à toutes les belles années qui vous attendent. Nous vous aimons !",
        status: "approved",
        created_at: ago(147),
      },
      {
        id: randomUUID(),
        guest_id: guests[2].id,
        author_name: "Thomas",
        message: "So sorry to miss it. Wishing you a lifetime of quiet mornings and loud laughter.",
        status: "pending",
        created_at: ago(94),
      },
    ],
    photos: [],
    seq,
  };
}

const g = globalThis as unknown as { __weddingDemoStore?: Store };
function store(): Store {
  if (!g.__weddingDemoStore) g.__weddingDemoStore = seed();
  return g.__weddingDemoStore;
}

const clone = <T,>(v: T): T => structuredClone(v);

export const demoRepo: Repo = {
  async listPhotos() {
    return clone(store().photos);
  },
  async addPhoto(bytes, contentType) {
    store().photos.push({
      id: randomUUID(),
      url: `data:${contentType};base64,${Buffer.from(bytes).toString("base64")}`,
      created_at: new Date().toISOString(),
    });
  },
  async deletePhoto(id) {
    const s = store();
    s.photos = s.photos.filter((p) => p.id !== id);
  },

  async getSettings() {
    return clone(store().settings);
  },
  async updateSettings(patch) {
    const s = store();
    s.settings = { ...s.settings, ...patch, updated_at: new Date().toISOString() };
  },

  async listGuests() {
    return clone([...store().guests].sort((a, b) => b.created_at.localeCompare(a.created_at)));
  },
  async getGuest(id) {
    return clone(store().guests.find((x) => x.id === id) ?? null);
  },
  async getGuestByToken(token) {
    return clone(
      store().guests.find((x) => x.invite_token === token && x.invite_status === "active") ?? null,
    );
  },
  async createGuests(inputs) {
    const now = new Date().toISOString();
    const created = inputs.map((i) => guest({ ...i, created_at: now }));
    store().guests.push(...created);
    return clone(created);
  },
  async updateGuest(id, patch) {
    const x = store().guests.find((y) => y.id === id);
    if (x) Object.assign(x, patch, { updated_at: new Date().toISOString() });
  },
  async deleteGuests(ids) {
    const s = store();
    s.guests = s.guests.filter((x) => !ids.includes(x.id));
    s.events = s.events.filter((e) => !e.guest_id || !ids.includes(e.guest_id));
    for (const e of s.guestbook) if (e.guest_id && ids.includes(e.guest_id)) e.guest_id = null;
  },
  async setInvite(id, token, status) {
    const x = store().guests.find((y) => y.id === id);
    if (!x) return;
    x.invite_token = token;
    x.invite_status = status;
    if (token) x.invite_generated_at = new Date().toISOString();
  },
  async resetRsvp(id) {
    const x = store().guests.find((y) => y.id === id);
    if (!x) return;
    Object.assign(x, {
      rsvp_status: "pending",
      attendees: null,
      accommodation: null,
      dietary: null,
      message: null,
      rsvp_answers: {},
      responded_at: null,
      rsvp_updated_at: null,
    });
  },

  async recordOpen(guestId) {
    const x = store().guests.find((y) => y.id === guestId);
    if (!x) return;
    const now = new Date().toISOString();
    x.open_count += 1;
    x.first_opened_at ??= now;
    x.last_opened_at = now;
    await demoRepo.addEvent(guestId, "opened");
  },
  async saveRsvp(guestId, rsvp) {
    const x = store().guests.find((y) => y.id === guestId);
    if (!x) throw new Error("Guest not found");
    const now = new Date().toISOString();
    Object.assign(x, {
      rsvp_status: rsvp.status,
      attendees: rsvp.attendees,
      accommodation: rsvp.accommodation,
      dietary: rsvp.dietary,
      message: rsvp.message,
      rsvp_answers: rsvp.answers,
      responded_at: x.responded_at ?? now,
      rsvp_updated_at: now,
      rsvp_revision: x.rsvp_revision + 1,
      updated_at: now,
    });
    return clone(x);
  },

  async addEvent(guestId, kind) {
    const s = store();
    s.events.unshift({ id: ++s.seq, guest_id: guestId, kind, created_at: new Date().toISOString() });
  },
  async listEvents(limit) {
    return clone(store().events.slice(0, limit));
  },

  async listGuestbook(opts) {
    return clone(
      store()
        .guestbook.filter((e) => !opts?.status || e.status === opts.status)
        .sort((a, b) => b.created_at.localeCompare(a.created_at)),
    );
  },
  async countGuestbookByGuest(guestId) {
    return store().guestbook.filter((e) => e.guest_id === guestId).length;
  },
  async addGuestbookEntry(e) {
    store().guestbook.unshift({
      id: randomUUID(),
      status: "pending",
      created_at: new Date().toISOString(),
      ...e,
    });
  },
  async setGuestbookStatus(id, status) {
    const e = store().guestbook.find((x) => x.id === id);
    if (e) e.status = status;
  },
  async deleteGuestbookEntry(id) {
    const s = store();
    s.guestbook = s.guestbook.filter((x) => x.id !== id);
  },

  async isAdminEmail() {
    return true;
  },
};
