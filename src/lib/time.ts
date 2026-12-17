import type { Lang } from "./types";

/** Offset (ms) of `timeZone` from UTC at instant `ts`. */
function tzOffsetMs(timeZone: string, ts: number): number {
  const dtf = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const p: Record<string, string> = {};
  for (const part of dtf.formatToParts(new Date(ts))) p[part.type] = part.value;
  const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second);
  return asUtc - Math.floor(ts / 1000) * 1000;
}

/**
 * Converts a wall-clock date/time in a given IANA time zone into a real
 * instant. e.g. ("2027-05-22", "13:30", "Europe/Paris") → 2027-05-22T11:30:00Z
 */
export function zonedTimeToUtc(date: string, time: string, timeZone: string): Date {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = (time || "00:00").split(":").map(Number);
  const guess = Date.UTC(y, m - 1, d, hh || 0, mm || 0);
  const first = tzOffsetMs(timeZone, guess);
  let ts = guess - first;
  const second = tzOffsetMs(timeZone, ts);
  if (second !== first) ts = guess - second;
  return new Date(ts);
}

/** End of the given calendar day in the time zone (used for RSVP deadline). */
export function endOfDayUtc(date: string, timeZone: string): Date {
  return new Date(zonedTimeToUtc(date, "23:59", timeZone).getTime() + 59_999);
}

const locale = (lang: Lang) => (lang === "fr" ? "fr-FR" : "en-GB");

/** Formats a plain YYYY-MM-DD date without any time-zone drift. */
export function formatDate(date: string, lang: Lang, opts: Intl.DateTimeFormatOptions) {
  const [y, m, d] = date.split("-").map(Number);
  return new Intl.DateTimeFormat(locale(lang), { ...opts, timeZone: "UTC" }).format(
    new Date(Date.UTC(y, m - 1, d, 12)),
  );
}

export function formatLongDate(date: string, lang: Lang) {
  return formatDate(date, lang, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export function dateParts(date: string, lang: Lang) {
  return {
    weekday: formatDate(date, lang, { weekday: "long" }),
    day: formatDate(date, lang, { day: "numeric" }),
    month: formatDate(date, lang, { month: "long" }),
    year: formatDate(date, lang, { year: "numeric" }),
  };
}

/** "13:30" → "1:30 PM" (en) / "13h30" (fr) */
export function formatTime(time: string, lang: Lang) {
  const [h, m] = time.split(":").map(Number);
  if (Number.isNaN(h)) return time;
  if (lang === "fr") return `${h}h${String(m || 0).padStart(2, "0")}`;
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m || 0).padStart(2, "0")} ${suffix}`;
}

/** 22 · 05 · 2027 */
export function formatDotted(date: string) {
  const [y, m, d] = date.split("-");
  return `${d} · ${m} · ${y}`;
}

export function toRoman(n: number) {
  const map: [number, string][] = [
    [1000, "M"], [900, "CM"], [500, "D"], [400, "CD"], [100, "C"], [90, "XC"],
    [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"],
  ];
  let out = "";
  for (const [v, s] of map) while (n >= v) { out += s; n -= v; }
  return out;
}

export function formatDateTimeShort(iso: string | null | undefined, timeZone = "Europe/Paris") {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone,
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function relativeTime(iso: string | null | undefined, now = Date.now()) {
  if (!iso) return "—";
  const diff = Math.round((new Date(iso).getTime() - now) / 1000);
  const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  const abs = Math.abs(diff);
  if (abs < 60) return rtf.format(diff, "second");
  if (abs < 3600) return rtf.format(Math.round(diff / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), "hour");
  if (abs < 86400 * 30) return rtf.format(Math.round(diff / 86400), "day");
  return formatDateTimeShort(iso);
}
