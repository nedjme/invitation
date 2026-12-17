import type { Guest } from "./types";

export interface Stats {
  guests: number;
  invitedSeats: number;
  linksActive: number;
  linksRevoked: number;
  opened: number;
  accepted: number;
  declined: number;
  pending: number;
  confirmedAttendees: number;
  accommodation: {
    needed: { guests: number; people: number };
    arranged: { guests: number; people: number };
    unsure: { guests: number; people: number };
  };
}

export function computeStats(guests: Guest[]): Stats {
  const s: Stats = {
    guests: guests.length,
    invitedSeats: 0,
    linksActive: 0,
    linksRevoked: 0,
    opened: 0,
    accepted: 0,
    declined: 0,
    pending: 0,
    confirmedAttendees: 0,
    accommodation: {
      needed: { guests: 0, people: 0 },
      arranged: { guests: 0, people: 0 },
      unsure: { guests: 0, people: 0 },
    },
  };
  for (const g of guests) {
    s.invitedSeats += g.max_attendees;
    if (g.invite_status === "active") s.linksActive++;
    if (g.invite_status === "revoked") s.linksRevoked++;
    if (g.first_opened_at) s.opened++;
    s[g.rsvp_status]++;
    if (g.rsvp_status === "accepted") {
      const people = g.attendees ?? 1;
      s.confirmedAttendees += people;
      if (g.accommodation) {
        s.accommodation[g.accommodation].guests++;
        s.accommodation[g.accommodation].people += people;
      }
    }
  }
  return s;
}

export const fullName = (g: Pick<Guest, "first_name" | "last_name">) =>
  `${g.first_name} ${g.last_name}`.trim();
