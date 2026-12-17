import type { ThemeAccent, ThemePaper } from "./types";

/** The invitation's themable presets — one source for the page and the admin. */
export const ACCENT_PRESETS: Record<ThemeAccent, { label: string; accent: string; soft: string }> = {
  olive: { label: "Deep olive", accent: "#34483b", soft: "#46604f" },
  terracotta: { label: "Terracotta", accent: "#9a6440", soft: "#b17b55" },
  walnut: { label: "Walnut", accent: "#44352f", soft: "#5d4a41" },
};

export const PAPER_PRESETS: Record<ThemePaper, { label: string; paper: string; deep: string }> = {
  ivory: { label: "Ivory", paper: "#f7f4ed", deep: "#eae2d4" },
  limestone: { label: "Limestone", paper: "#efe8db", deep: "#e3d9c7" },
  plaster: { label: "Plaster", paper: "#f2ede3", deep: "#e6dfd1" },
};

export const ACCENT_IDS = Object.keys(ACCENT_PRESETS) as [ThemeAccent, ...ThemeAccent[]];
export const PAPER_IDS = Object.keys(PAPER_PRESETS) as [ThemePaper, ...ThemePaper[]];

/** Values saved before the redesign map onto the nearest new preset. */
export function normaliseAccent(v: unknown): ThemeAccent {
  return typeof v === "string" && v in ACCENT_PRESETS ? (v as ThemeAccent) : "olive";
}
export function normalisePaper(v: unknown): ThemePaper {
  return typeof v === "string" && v in PAPER_PRESETS ? (v as ThemePaper) : "ivory";
}
