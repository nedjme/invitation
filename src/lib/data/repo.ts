import type {
  EventKind,
  Guest,
  GuestbookEntry,
  GuestbookStatus,
  GuestInput,
  InvitationEvent,
  InviteStatus,
  Photo,
  RsvpInput,
  WeddingSettings,
} from "../types";

/** Storage interface. Implemented by Supabase (production) and an in-memory demo store. */
export interface Repo {
  getSettings(): Promise<WeddingSettings>;
  updateSettings(patch: Partial<WeddingSettings>): Promise<void>;

  listGuests(): Promise<Guest[]>;
  getGuest(id: string): Promise<Guest | null>;
  getGuestByToken(token: string): Promise<Guest | null>;
  createGuests(inputs: GuestInput[]): Promise<Guest[]>;
  updateGuest(id: string, patch: Partial<GuestInput>): Promise<void>;
  deleteGuests(ids: string[]): Promise<void>;
  setInvite(id: string, token: string | null, status: InviteStatus): Promise<void>;
  resetRsvp(id: string): Promise<void>;

  recordOpen(guestId: string): Promise<void>;
  saveRsvp(guestId: string, rsvp: RsvpInput): Promise<Guest>;

  addEvent(guestId: string | null, kind: EventKind): Promise<void>;
  listEvents(limit: number): Promise<InvitationEvent[]>;

  listGuestbook(opts?: { status?: GuestbookStatus }): Promise<GuestbookEntry[]>;
  countGuestbookByGuest(guestId: string): Promise<number>;
  addGuestbookEntry(e: Pick<GuestbookEntry, "guest_id" | "author_name" | "message">): Promise<void>;
  setGuestbookStatus(id: string, status: GuestbookStatus): Promise<void>;
  deleteGuestbookEntry(id: string): Promise<void>;

  listPhotos(): Promise<Photo[]>;
  addPhoto(bytes: Uint8Array, contentType: string): Promise<void>;
  deletePhoto(id: string): Promise<void>;

  isAdminEmail(email: string): Promise<boolean>;
}
