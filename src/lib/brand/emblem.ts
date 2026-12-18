/*
 * The N × A monogram — single source of geometry for the website, the static
 * brand files in /public/brand and the link-preview image.
 *
 * An engraved, interlaced monogram (240 × 240 box): a tall A in front of a
 * broad N, the two woven over and under one another. Heavy strokes are
 * line-engraved (hatched), hairlines are left open, every stroke is traced by
 * a fine double contour, the feet and shoulders end in curled terminals and
 * the A is crowned with an eight-pointed star.
 *
 * Pure data + string builders: no React, safe on the server and in scripts.
 */

export const INITIALS = ["N", "A"] as const;

type Pt = [number, number];
const r2 = (n: number) => Math.round(n * 100) / 100;
const poly = (pts: Pt[]) => `M${pts.map(([x, y]) => `${r2(x)} ${r2(y)}`).join(" L")} Z`;
/** Optical centring: the letters are drawn high and shifted down as a whole. */
export const SHIFT = 13;
const P = poly;
const rect = (x: number, y: number, w: number, h: number) => P([[x, y], [x + w, y], [x + w, y + h], [x, y + h]]);

/* ── The letters ─────────────────────────────────────────────────────────── */
export interface Letter {
  /** Heavy strokes: line-engraved. */
  heavy: string[];
  /** Hairlines and serifs: open, traced only. */
  light: string[];
}

export const LETTER_A: Letter = {
  heavy: [P([[115, 34], [133, 34], [202, 198], [184, 198]])],
  light: [
    P([[113, 34], [121, 34], [47, 198], [39, 198]]), // hairline leg
    rect(66, 146, 102, 6), // crossbar
    rect(22, 198, 38, 6), // feet
    rect(170, 198, 46, 6),
    rect(111, 31, 24, 4), // capital under the crown
  ],
};

export const LETTER_N: Letter = {
  heavy: [rect(64, 52, 16, 134), rect(150, 52, 16, 134)],
  light: [
    P([[68, 52], [77, 52], [164, 186], [155, 186]]), // diagonal hairline
    rect(50, 52, 36, 5), // serifs
    rect(144, 52, 30, 5),
    rect(54, 181, 34, 5),
    rect(144, 181, 30, 5),
  ],
};

/**
 * Where the N passes over the A. Elsewhere the A lies on top: the A holds the
 * N on the left, the N holds the A on the right.
 */
export const N_OVER: [number, number, number, number][] = [
  [143, 66, 32, 100], // right stem over the heavy leg and the crossbar
  [122, 136, 25, 26], // diagonal over the crossbar
];

/** Curled terminals, drawn as fine strokes ending in a ball. */
export const CURLS: { d: string; ball: Pt }[] = [
  { d: "M22 201 C 10 201, 4 190, 10 182 C 15 175, 25 178, 24 186 C 23 191, 17 191, 16 187", ball: [16, 187] },
  { d: "M216 201 C 228 201, 234 190, 228 182 C 223 175, 213 178, 214 186 C 215 191, 221 191, 222 187", ball: [222, 187] },
  { d: "M50 54.5 C 38 54.5, 34 65, 40 71 C 45 76, 53 72, 51 66 C 50 62, 45 63, 45 66", ball: [45, 66] },
  { d: "M174 54.5 C 186 54.5, 190 65, 184 71 C 179 76, 171 72, 173 66 C 174 62, 179 63, 179 66", ball: [179, 66] },
];

/** The crown: a small eight-pointed star on the A's apex. */
export const CROWN = { cx: 123, cy: 21, r: 10.5 };

const all = (l: Letter) => [...l.heavy, ...l.light].join(" ");
export const A_D = all(LETTER_A);
export const N_D = all(LETTER_N);

/** 16-point outline of an eight-pointed star (two overlapping squares). */
export function starPoints(cx: number, cy: number, R: number, rotate = 0) {
  const r = R * 0.7654;
  const pts: string[] = [];
  for (let k = 0; k < 16; k++) {
    const a = ((k * 22.5 + rotate) * Math.PI) / 180;
    const rad = k % 2 === 0 ? R : r;
    pts.push(`${r2(cx + rad * Math.cos(a))},${r2(cy + rad * Math.sin(a))}`);
  }
  return pts.join(" ");
}

/* ── Rosette: the larger geometric composition the emblem emerges from ── */
// Centred on 0,0; radius ≈ 240. Each entry is drawn as one stroke.
export const ROSETTE: { d: string; ring: number; width: number }[] = (() => {
  const P = (r: number, deg: number): Pt => [r * Math.cos((deg * Math.PI) / 180), r * Math.sin((deg * Math.PI) / 180)];
  const starPoly = (n: number, step: number, R: number, rot = 0) => {
    const pts: Pt[] = [];
    let i = 0;
    do {
      pts.push(P(R, rot + (i * 360) / n));
      i = (i + step) % n;
    } while (i !== 0);
    return poly(pts);
  };
  const circle = (r: number) => `M${r} 0 A${r} ${r} 0 1 1 ${-r} 0 A${r} ${r} 0 1 1 ${r} 0 Z`;
  const out: { d: string; ring: number; width: number }[] = [];
  out.push({ d: circle(30), ring: 0, width: 0.8 });
  out.push({ d: starPoly(8, 3, 58, -90), ring: 1, width: 0.9 });
  out.push({ d: starPoly(8, 3, 58, -67.5), ring: 1, width: 0.9 });
  out.push({ d: starPoly(16, 5, 122, -90), ring: 2, width: 0.8 });
  out.push({
    d: Array.from({ length: 16 }, (_, k) => {
      const [a, b] = [P(62, k * 22.5 + 11.25), P(118, k * 22.5 + 11.25)];
      return `M${r2(a[0])} ${r2(a[1])} L${r2(b[0])} ${r2(b[1])}`;
    }).join(" "),
    ring: 2,
    width: 0.5,
  });
  out.push({ d: starPoly(8, 3, 176, -90), ring: 3, width: 0.7 });
  out.push({ d: starPoly(8, 3, 176, -67.5), ring: 3, width: 0.7 });
  out.push({
    d: Array.from({ length: 16 }, (_, k) => {
      const [cx, cy] = P(206, k * 22.5 - 90);
      return `M${starPoints(cx, cy, 11, k * 22.5).replace(/ /g, " L")} Z`;
    }).join(" "),
    ring: 4,
    width: 0.6,
  });
  out.push({ d: circle(236), ring: 5, width: 0.5 });
  return out;
})();

/* ── SVG string builder (static files, OG image, server-rendered marks) ── */
export type EmblemVariant = "gold" | "embossed" | "mono";

export const GOLD_STOPS: [number, string][] = [
  [0, "#6b4d20"],
  [0.26, "#a8843f"],
  [0.47, "#d9bd7f"],
  [0.56, "#ecd8a4"],
  [0.7, "#b8955a"],
  [1, "#76572a"],
];

export interface EmblemSvgOptions {
  variant?: EmblemVariant;
  /** Shorthand for detail "simple": solid letters for small sizes and favicons. */
  simplified?: boolean;
  /** Level of engraving; defaults to "full" (or "simple" when simplified). */
  detail?: EmblemDetail;
  /** Colour for the mono variant. */
  color?: string;
  /** Prefix for ids, unique per page. */
  id?: string;
  size?: number | string;
  title?: string;
  background?: string;
  /** Extra padding around the mark, in emblem units. */
  pad?: number;
}

const BOX = `x="-30" y="-30" width="300" height="300"`;

/**
 * How much of the engraving to draw. `full` (large sizes): hatched heavy
 * strokes, open hairlines, a double contour. `medium` (roughly 72–260px): a
 * coarser hatch, solid hairlines and the outer contour, so nothing shimmers.
 * `simple` (favicons, small marks): solid letters only.
 */
export type EmblemDetail = "full" | "medium" | "simple";

/** The detail that renders cleanly at a given on-screen size, in CSS px. */
export const detailFor = (px: number): EmblemDetail => (px < 72 ? "simple" : px < 260 ? "medium" : "full");

/**
 * Everything but the <svg> wrapper: defs and body, with ids prefixed.
 * Shared by the static builder and the animated component.
 */
export function emblemParts({ id, ink, detail }: { id: string; ink: string; detail: EmblemDetail }) {
  const defs: string[] = [];
  const simple = detail === "simple";
  const full = detail === "full";
  const zones = N_OVER.map(([x, y, w, h]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}"/>`).join("");
  const gap = simple ? 5.5 : 11;
  defs.push(`<clipPath id="${id}-z">${zones}</clipPath>`);
  // weave: the letter underneath gives way around the one on top
  defs.push(
    `<mask id="${id}-mn" maskUnits="userSpaceOnUse" ${BOX}><rect ${BOX} fill="#fff"/>` +
      `<path d="${A_D}" fill="#000" stroke="#000" stroke-width="${gap}" stroke-linejoin="round"/>` +
      `<g fill="#fff">${zones}</g></mask>`,
    `<mask id="${id}-ma" maskUnits="userSpaceOnUse" ${BOX}><rect ${BOX} fill="#fff"/>` +
      `<g clip-path="url(#${id}-z)"><path d="${N_D}" fill="#000" stroke="#000" stroke-width="${gap}" stroke-linejoin="round"/></g></mask>`,
  );
  if (!simple) {
    const [pitch, line] = full ? [2.7, 1.2] : [4.6, 2.3];
    defs.push(
      `<pattern id="${id}-hp" patternUnits="userSpaceOnUse" width="8" height="${pitch}"><rect width="8" height="${line}" fill="#fff"/></pattern>`,
    );
  }

  const letter = (k: "a" | "n", L: Letter) => {
    const d = [...L.heavy, ...L.light].join(" ");
    if (simple) return `<path d="${d}" fill="${ink}"/>`;
    const heavy = L.heavy.join(" ");
    const light = L.light.join(" ");
    // engraving: horizontal lines inside the heavy strokes
    defs.push(
      `<clipPath id="${id}-hc${k}"><path d="${heavy}"/></clipPath>`,
      `<mask id="${id}-h${k}" maskUnits="userSpaceOnUse" ${BOX}><g clip-path="url(#${id}-hc${k})"><rect ${BOX} fill="url(#${id}-hp)"/></g></mask>`,
      // a second line standing a little way outside every stroke
      `<mask id="${id}-r${k}" maskUnits="userSpaceOnUse" ${BOX}><rect ${BOX} fill="#fff"/>` +
        `<path d="${d}" fill="#000" stroke="#000" stroke-width="${full ? 4.8 : 4.6}" stroke-linejoin="miter"/></mask>`,
      `<mask id="${id}-o${k}" maskUnits="userSpaceOnUse" ${BOX}>` +
        // the contour hugging the stroke (full detail only: solid hairlines carry their own edge)
        (full
          ? `<path d="${d}" fill="none" stroke="#fff" stroke-width="2.6" stroke-linejoin="miter"/><path d="${d}" fill="#000"/>`
          : `<path d="${heavy}" fill="none" stroke="#fff" stroke-width="2.8" stroke-linejoin="miter"/><path d="${d}" fill="#000"/>`) +
        `<path d="${d}" fill="none" stroke="#fff" stroke-width="${full ? 7.4 : 7.6}" stroke-linejoin="miter" mask="url(#${id}-r${k})"/></mask>`,
    );
    return (
      `<rect ${BOX} fill="${ink}" mask="url(#${id}-h${k})"/>` +
      (full ? "" : `<path d="${light}" fill="${ink}"/>`) +
      `<rect ${BOX} fill="${ink}" mask="url(#${id}-o${k})"/>`
    );
  };

  const curls =
    `<g fill="none" stroke="${ink}" stroke-width="${simple ? 3.6 : full ? 1.9 : 2.4}" stroke-linecap="round">${CURLS.map((c) => `<path d="${c.d}"/>`).join("")}</g>` +
    `<g fill="${ink}">${CURLS.map((c) => `<circle cx="${c.ball[0]}" cy="${c.ball[1]}" r="${simple ? 3.8 : full ? 2.6 : 3}"/>`).join("")}</g>`;
  const crown =
    `<polygon points="${starPoints(CROWN.cx, CROWN.cy, CROWN.r, 22.5)}" fill="${ink}"/>` +
    (full ? `<polygon points="${starPoints(CROWN.cx, CROWN.cy, CROWN.r * 0.5, 0)}" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width=".7"/>` : "");

  const letters = `<g mask="url(#${id}-mn)">${letter("n", LETTER_N)}</g><g mask="url(#${id}-ma)">${letter("a", LETTER_A)}</g>`;
  const body = `<g transform="translate(0 ${SHIFT})">${letters}${curls}${crown}</g>`;
  return { defs: defs.join(""), letters, curls, crown, body };
}

export function emblemSvg({
  variant = "gold",
  simplified = false,
  detail,
  color = "currentColor",
  id = "na",
  size,
  title = "N × A",
  background,
  pad = 12,
}: EmblemSvgOptions = {}) {
  const g = `${id}-g`;
  const ink = variant === "mono" ? color : `url(#${g})`;
  const vb = `${-pad} ${-pad} ${240 + 2 * pad} ${240 + 2 * pad}`;
  const dim = size != null ? ` width="${size}" height="${size}"` : "";
  const defs: string[] = [];

  if (variant !== "mono") {
    defs.push(
      `<linearGradient id="${g}" gradientUnits="userSpaceOnUse" x1="24" y1="20" x2="216" y2="220">${GOLD_STOPS.map(
        ([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`,
      ).join("")}</linearGradient>`,
    );
  }
  if (variant === "embossed") {
    defs.push(
      `<filter id="${id}-emb" x="-10%" y="-10%" width="120%" height="120%">` +
        `<feGaussianBlur in="SourceAlpha" stdDeviation="0.7" result="b"/>` +
        `<feSpecularLighting in="b" surfaceScale="2" specularConstant="0.8" specularExponent="18" lighting-color="#fff6dc" result="s"><feDistantLight azimuth="235" elevation="48"/></feSpecularLighting>` +
        `<feComposite in="s" in2="SourceAlpha" operator="in" result="s2"/>` +
        `<feComposite in="SourceGraphic" in2="s2" operator="arithmetic" k1="0" k2="1" k3="0.55" k4="0" result="lit"/>` +
        `<feDropShadow in="lit" dx="0" dy="1" stdDeviation="0.8" flood-color="#2a1d0a" flood-opacity="0.35"/>` +
        `</filter>`,
    );
  }
  const parts = emblemParts({ id, ink, detail: detail ?? (simplified ? "simple" : "full") });
  const body = parts.body;

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}"${dim} role="img" aria-label="${title}">` +
    `<title>${title}</title><defs>${defs.join("")}${parts.defs}</defs>` +
    (background ? `<rect x="${-pad}" y="${-pad}" width="${240 + 2 * pad}" height="${240 + 2 * pad}" fill="${background}"/>` : "") +
    (variant === "embossed" ? `<g filter="url(#${id}-emb)">${body}</g>` : body) +
    `</svg>`
  );
}

/** Favicon: the mark on a deep-olive tile. */
export function faviconSvg() {
  const inner = emblemSvg({ variant: "gold", simplified: true, id: "fav", pad: 0 })
    .replace(/^<svg[^>]*>/, "")
    .replace(/<\/svg>$/, "")
    .replace(/<title>.*?<\/title>/, "");
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">` +
    `<rect width="64" height="64" rx="14" fill="#2c3d32"/>` +
    `<g transform="translate(4 4) scale(${56 / 240})">${inner}</g></svg>`
  );
}
