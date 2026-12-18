export type RsvpStatus = "pending" | "accepted" | "declined";
export type Accommodation = "needed" | "arranged" | "unsure";
export type InviteStatus = "not_generated" | "active" | "revoked";
export type Lang = "en" | "fr";

export type ThemeAccent = "olive" | "terracotta" | "walnut";
export type ThemePaper = "ivory" | "limestone" | "plaster";

export type CustomQuestionType = "text" | "yesno" | "choice";

export interface CustomQuestion {
  id: string;
  label: string;
  label_fr?: string;
  type: CustomQuestionType;
  options?: string[];
  required?: boolean;
  /** Who sees it: only guests who accept, or everyone. */
  audience: "accepted" | "all";
}

export interface WeddingSettings {
  partner_one: string;
  partner_two: string;
  wedding_date: string; // YYYY-MM-DD
  ceremony_time: string; // HH:MM
  timezone: string;

  venue_name: string;
  venue_address: string;
  venue_maps_url: string;

  restaurant_published: boolean;
  restaurant_name: string | null;
  restaurant_address: string | null;
  restaurant_maps_url: string | null;
  restaurant_time: string | null;

  invitation_message: string | null;
  invitation_message_fr: string | null;
  closing_message: string | null;
  closing_message_fr: string | null;
  dress_code: string | null;
  dress_code_fr: string | null;

  rsvp_open: boolean;
  rsvp_deadline: string | null; // YYYY-MM-DD
  custom_questions: CustomQuestion[];

  theme_accent: ThemeAccent;
  theme_paper: ThemePaper;
  show_countdown: boolean;
  music_url: string | null;
  /** Background music under the invitation (the generated score or music_url). */
  music_enabled: boolean;
  /** Whether sound starts switched on — it still only plays after the guest taps. */
  sound_default: "on" | "off";
  guestbook_enabled: boolean;
  guestbook_public: boolean;

  updated_at?: string;
}

export interface Guest {
  id: string;
  first_name: string;
  last_name: string;
  greeting_name: string | null;
  email: string | null;
  phone: string | null;
  max_attendees: number;
  language: Lang;
  notes: string | null;

  invite_token: string | null;
  invite_status: InviteStatus;
  invite_generated_at: string | null;

  open_count: number;
  first_opened_at: string | null;
  last_opened_at: string | null;

  rsvp_status: RsvpStatus;
  attendees: number | null;
  accommodation: Accommodation | null;
  dietary: string | null;
  message: string | null;
  rsvp_answers: Record<string, string>;
  responded_at: string | null;
  rsvp_updated_at: string | null;
  rsvp_revision: number;

  created_at: string;
  updated_at: string;
}

export type GuestInput = Pick<
  Guest,
  | "first_name"
  | "last_name"
  | "greeting_name"
  | "email"
  | "phone"
  | "max_attendees"
  | "language"
  | "notes"
>;

export interface RsvpInput {
  status: Exclude<RsvpStatus, "pending">;
  attendees: number | null;
  accommodation: Accommodation | null;
  dietary: string | null;
  message: string | null;
  answers: Record<string, string>;
}

export type EventKind =
  | "opened"
  | "rsvp_accepted"
  | "rsvp_declined"
  | "rsvp_updated"
  | "link_generated"
  | "link_revoked"
  | "guestbook";

export interface InvitationEvent {
  id: number | string;
  guest_id: string | null;
  kind: EventKind;
  created_at: string;
}

export type GuestbookStatus = "pending" | "approved" | "hidden";

export interface GuestbookEntry {
  id: string;
  guest_id: string | null;
  author_name: string;
  message: string;
  status: GuestbookStatus;
  created_at: string;
}

/** The subset of a guest that is safe to send to the guest's browser. */
export interface PublicGuest {
  firstName: string;
  greetingName: string;
  maxAttendees: number;
  language: Lang;
  rsvp: {
    status: RsvpStatus;
    attendees: number | null;
    accommodation: Accommodation | null;
    dietary: string | null;
    message: string | null;
    answers: Record<string, string>;
    updatedAt: string | null;
  };
}

/** A photograph the couple chose to share on the invitation. */
export interface Photo {
  id: string;
  url: string;
  created_at: string;
}
