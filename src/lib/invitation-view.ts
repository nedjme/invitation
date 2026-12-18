import { resolveMusic } from "@/lib/audio/tracks";
import { googleCalendarUrl } from "./calendar";
import { endOfDayUtc, zonedTimeToUtc } from "./time";
import type {
  CustomQuestion,
  Guest,
  PublicGuest,
  ThemeAccent,
  ThemePaper,
  WeddingSettings,
} from "./types";

/** Everything the guest's browser needs to render the invitation — nothing more. */
export interface InvitationView {
  partnerOne: string;
  partnerTwo: string;
  partnerOneFirst: string;
  partnerTwoFirst: string;
  date: string;
  time: string;
  timezone: string;
  targetIso: string;
  venue: { name: string; address: string; mapsUrl: string; appleMapsUrl: string };
  restaurant: { name: string; address: string | null; mapsUrl: string | null; time: string | null } | null;
  message: { en: string | null; fr: string | null };
  closing: { en: string | null; fr: string | null };
  dressCode: { en: string | null; fr: string | null };
  rsvpOpen: boolean;
  rsvpDeadline: string | null;
  questions: CustomQuestion[];
  theme: { accent: ThemeAccent; paper: ThemePaper };
  showCountdown: boolean;
  musicUrl: string | null;
  sound: { musicEnabled: boolean; defaultOn: boolean };
  guestbookEnabled: boolean;
  guestbookPublic: boolean;
  guestbook: { author: string; message: string }[];
  googleCalendarUrl: string;
  photos: { url: string }[];
}

const firstName = (full: string) => {
  const parts = full.trim().split(/\s+/);
  return parts.length > 1 ? parts.slice(0, -1).join(" ") : full;
};

export function isRsvpOpen(s: WeddingSettings, now = new Date()) {
  if (!s.rsvp_open) return false;
  if (s.rsvp_deadline && now > endOfDayUtc(s.rsvp_deadline, s.timezone)) return false;
  return true;
}

export function buildInvitationView(
  s: WeddingSettings,
  guestbook: { author_name: string; message: string }[],
  photos: { url: string }[] = [],
): InvitationView {
  const fullAddress = `${s.venue_name}, ${s.venue_address}`;
  return {
    partnerOne: s.partner_one,
    partnerTwo: s.partner_two,
    partnerOneFirst: firstName(s.partner_one),
    partnerTwoFirst: firstName(s.partner_two),
    date: s.wedding_date,
    time: s.ceremony_time,
    timezone: s.timezone,
    targetIso: zonedTimeToUtc(s.wedding_date, s.ceremony_time, s.timezone).toISOString(),
    venue: {
      name: s.venue_name,
      address: s.venue_address,
      mapsUrl: s.venue_maps_url,
      appleMapsUrl: `https://maps.apple.com/?q=${encodeURIComponent(fullAddress)}`,
    },
    restaurant:
      s.restaurant_published && s.restaurant_name
        ? {
            name: s.restaurant_name,
            address: s.restaurant_address,
            mapsUrl:
              s.restaurant_maps_url ||
              (s.restaurant_address
                ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${s.restaurant_name}, ${s.restaurant_address}`)}`
                : null),
            time: s.restaurant_time,
          }
        : null,
    message: { en: s.invitation_message, fr: s.invitation_message_fr },
    closing: { en: s.closing_message, fr: s.closing_message_fr },
    dressCode: { en: s.dress_code, fr: s.dress_code_fr },
    rsvpOpen: isRsvpOpen(s),
    rsvpDeadline: s.rsvp_deadline,
    questions: s.custom_questions,
    theme: { accent: s.theme_accent, paper: s.theme_paper },
    showCountdown: s.show_countdown,
    musicUrl: resolveMusic(s.music_url),
    sound: { musicEnabled: s.music_enabled, defaultOn: s.sound_default !== "off" },
    guestbookEnabled: s.guestbook_enabled,
    guestbookPublic: s.guestbook_public,
    guestbook: guestbook.map((g) => ({ author: g.author_name, message: g.message })),
    googleCalendarUrl: googleCalendarUrl(s),
    photos: photos.map((p) => ({ url: p.url })),
  };
}

export function toPublicGuest(g: Guest): PublicGuest {
  return {
    firstName: g.first_name,
    greetingName: g.greeting_name?.trim() || g.first_name,
    maxAttendees: g.max_attendees,
    language: g.language,
    rsvp: publicRsvp(g),
  };
}

export function publicRsvp(g: Guest): PublicGuest["rsvp"] {
  return {
    status: g.rsvp_status,
    attendees: g.attendees,
    accommodation: g.accommodation,
    dietary: g.dietary,
    message: g.message,
    answers: g.rsvp_answers ?? {},
    updatedAt: g.rsvp_updated_at,
  };
}
