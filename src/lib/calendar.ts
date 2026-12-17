import type { WeddingSettings } from "./types";
import { zonedTimeToUtc } from "./time";

const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

export function eventWindow(s: WeddingSettings) {
  const start = zonedTimeToUtc(s.wedding_date, s.ceremony_time, s.timezone);
  const end = new Date(start.getTime() + 90 * 60_000);
  return { start, end };
}

function title(s: WeddingSettings) {
  const first = (full: string) => full.split(" ").slice(0, -1).join(" ") || full;
  return `${first(s.partner_one)} & ${first(s.partner_two)} — Wedding`;
}

export function googleCalendarUrl(s: WeddingSettings) {
  const { start, end } = eventWindow(s);
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: title(s),
    dates: `${stamp(start)}/${stamp(end)}`,
    details: "Ceremony followed by dinner in the evening.",
    location: `${s.venue_name}, ${s.venue_address}`,
  });
  return `https://calendar.google.com/calendar/render?${params}`;
}

const esc = (v: string) => v.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");

export function icsFile(s: WeddingSettings) {
  const { start, end } = eventWindow(s);
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Wedding//Invitation//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:wedding-${s.wedding_date}@invitation`,
    `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(end)}`,
    `SUMMARY:${esc(title(s))}`,
    `LOCATION:${esc(`${s.venue_name}, ${s.venue_address}`)}`,
    `DESCRIPTION:${esc("Ceremony followed by dinner in the evening.")}`,
    "BEGIN:VALARM",
    "TRIGGER:-P1D",
    "ACTION:DISPLAY",
    "DESCRIPTION:Wedding tomorrow",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}
