import { supabasePublicKey, supabaseSecretKey, supabaseUrl } from "./supabase/env";
import type { WeddingSettings } from "./types";

/**
 * Demo mode lets the whole platform run without Supabase, using an in-memory
 * store seeded with sample guests. It is enabled automatically in development
 * when Supabase isn't configured, or explicitly with DEMO_MODE=1.
 * It is never enabled implicitly in production: a production build without
 * Supabase credentials refuses to serve data instead of exposing an open admin.
 */
export function isSupabaseConfigured(): boolean {
  return Boolean(supabaseUrl() && supabasePublicKey() && supabaseSecretKey());
}

export function isDemoMode(): boolean {
  if (process.env.DEMO_MODE === "1" || process.env.DEMO_MODE === "true") return true;
  return !isSupabaseConfigured() && process.env.NODE_ENV !== "production";
}

/** NEXT_PUBLIC_SITE_URL if it holds a real value (not the .env.example placeholder). */
export function explicitSiteUrl(): string | null {
  const v = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  return v && !/your-domain/.test(v) ? v.replace(/\/+$/, "") : null;
}

export function siteUrl(): string {
  const raw =
    explicitSiteUrl() ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : "http://localhost:3000");
  return raw.replace(/\/+$/, "");
}

export function invitationUrl(token: string): string {
  return `${siteUrl()}/invitation/${token}`;
}

export const DEFAULT_MESSAGE_EN = `We would be delighted to have you join us as we celebrate our marriage.

On {date}, at {time}, we will exchange our vows at the {venue}, surrounded by the people who mean the most to us.

Following the ceremony, we will continue the celebration over dinner together at a restaurant in the evening.

Having you there would make this day even more special.`;

export const DEFAULT_MESSAGE_FR = `Nous serions profondément heureux de vous compter parmi nous pour célébrer notre mariage.

Le {date}, à {time}, nous échangerons nos vœux à la {venue}, entourés des personnes qui comptent le plus pour nous.

Après la cérémonie, nous prolongerons la fête autour d'un dîner, le soir, dans un restaurant.

Votre présence rendrait cette journée plus belle encore.`;

export const DEFAULT_CLOSING_EN =
  "Thank you for being part of our story. We can't wait to share this day with you.";
export const DEFAULT_CLOSING_FR =
  "Merci de faire partie de notre histoire. Nous avons hâte de partager ce jour avec vous.";

export const DEFAULT_SETTINGS: WeddingSettings = {
  partner_one: "Nedjm Eddine Farah",
  partner_two: "Ayoub Sadry",
  wedding_date: "2027-05-22",
  ceremony_time: "13:30",
  timezone: "Europe/Paris",
  venue_name: "Mairie de Trappes",
  venue_address: "1 place de la République, 78190 Trappes, France",
  venue_maps_url:
    "https://www.google.com/maps/search/?api=1&query=Mairie%20de%20Trappes%2C%201%20place%20de%20la%20R%C3%A9publique%2C%2078190%20Trappes",
  restaurant_published: false,
  restaurant_name: null,
  restaurant_address: null,
  restaurant_maps_url: null,
  restaurant_time: null,
  invitation_message: null,
  invitation_message_fr: null,
  closing_message: null,
  closing_message_fr: null,
  dress_code: null,
  dress_code_fr: null,
  rsvp_open: true,
  rsvp_deadline: "2027-04-01",
  custom_questions: [],
  theme_accent: "olive",
  theme_paper: "ivory",
  show_countdown: true,
  music_url: null,
  music_enabled: true,
  sound_default: "on",
  guestbook_enabled: true,
  guestbook_public: false,
};
