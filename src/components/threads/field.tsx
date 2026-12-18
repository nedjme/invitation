"use client";

import { useEffect, useRef } from "react";

/**
 * The gold threads that carry the guest through the invitation.
 *
 * Six silk threads live in a 3D space in front of the page and are drawn in
 * perspective on one canvas. They are always forming something: a whirl in
 * the dark, the border of the envelope, a frame for the letter, the line the
 * photos hang on, two rings, an arch, a crescent moon, a knot, and the
 * small symbols of the reply (a loop for each guest, a doorway, a tagine,
 * a letter). When the
 * formation changes, every thread swings out through depth and settles into
 * the new shape, its head leading and its tail following.
 *
 * Anything can steer them through `threads` (a tiny store), so the envelope
 * and the story share the same threads from the first second to the last.
 */

export type Rect = { x: number; y: number; w: number; h: number };
export type Formation =
  | { kind: "far" }
  | { kind: "vortex" }
  | { kind: "arrival"; rect: Rect; rot: number }
  | { kind: "envelope"; rect: Rect; rot: number }
  | { kind: "halo"; rect: Rect }
  | { kind: "medallion"; rect: Rect }
  | { kind: "page"; rect: Rect }
  | { kind: "garland"; rect: Rect }
  | { kind: "rings"; rect: Rect }
  | { kind: "arch"; rect: Rect }
  | { kind: "night"; rect: Rect }
  | { kind: "knot"; rect: Rect }
  | { kind: "coil"; rect: Rect; n: number }
  | { kind: "door"; rect: Rect }
  | { kind: "tagine"; rect: Rect }
  | { kind: "letter"; rect: Rect };
export type Tone = "light" | "dark";

type State = { form: Formation; alpha: number; alphaDur: number; tone: Tone; shift: number; rev: number };
const state: State = { form: { kind: "far" }, alpha: 0, alphaDur: 0.8, tone: "dark", shift: 0, rev: 0 };
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export const threads = {
  /** Send the threads into a new formation. */
  form(f: Formation) {
    state.form = f;
    state.shift = 0;
    state.rev++;
    emit();
  },
  /** Fade them in or out. */
  fade(alpha: number, dur = 0.8) {
    state.alpha = alpha;
    state.alphaDur = dur;
    emit();
  },
  /** Colour them for a light or a dark scene. */
  tone(tone: Tone) {
    state.tone = tone;
    emit();
  },
  /** Move the current formation up (when the content under it scrolls). */
  shift(y: number) {
    state.shift = y;
  },
};

/* ── geometry ───────────────────────────────────────────────────────────── */

const T = 6; // threads
const P = 320; // points along each
const F = 1000; // focal length of the perspective, px
const PITCH = 30; // px of cord per full twist of a braid

type V = { x: number; y: number; z: number };
/** Where point u (0 = head, 1 = tail) of a thread is, at time t (s) and e s into its formation. */
type At = (u: number, t: number, o: V, e: number) => void;
/** One thread's path. `n` threads braid around the same path, this one at slot `k`. */
type Strand = {
  at: At;
  r: number;
  k: number;
  n: number;
  len: number;
  w: number;
  /** Plays out by itself from its first moment (no morph from the last shape). */
  direct?: boolean;
  /** Brightness along the thread (a comet's fading tail). */
  glow?: (u: number, e: number) => number;
  /** How brightly the head shines. */
  head?: (e: number) => number;
  /** Seconds it keeps moving on its own. */
  until?: number;
};

const TAU = Math.PI * 2;
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (q: number) => (q < 0.5 ? 4 * q * q * q : 1 - Math.pow(-2 * q + 2, 3) / 2);

/** A polyline resampled evenly along its length, read by a parameter 0..1. */
function poly(pts: [number, number][], closed: boolean, N = 720): { xs: Float32Array; ys: Float32Array; len: number } {
  const src = closed ? [...pts, pts[0]] : pts;
  const cum = [0];
  for (let i = 1; i < src.length; i++) cum.push(cum[i - 1] + Math.hypot(src[i][0] - src[i - 1][0], src[i][1] - src[i - 1][1]));
  const len = cum[cum.length - 1] || 1;
  const xs = new Float32Array(N + 1);
  const ys = new Float32Array(N + 1);
  let j = 1;
  for (let i = 0; i <= N; i++) {
    const d = (i / N) * len;
    while (j < cum.length - 1 && cum[j] < d) j++;
    const seg = cum[j] - cum[j - 1] || 1;
    const f = clamp((d - cum[j - 1]) / seg);
    xs[i] = src[j - 1][0] + (src[j][0] - src[j - 1][0]) * f;
    ys[i] = src[j - 1][1] + (src[j][1] - src[j - 1][1]) * f;
  }
  return { xs, ys, len };
}
const read = (p: { xs: Float32Array; ys: Float32Array }, u: number, o: V) => {
  const N = p.xs.length - 1;
  const f = clamp(u) * N;
  const i = Math.min(N - 1, Math.floor(f));
  const k = f - i;
  o.x = p.xs[i] + (p.xs[i + 1] - p.xs[i]) * k;
  o.y = p.ys[i] + (p.ys[i + 1] - p.ys[i]) * k;
  o.z = 0;
};

function roundRect(w: number, h: number, r: number): [number, number][] {
  // centred on the origin, clockwise from the top middle
  const out: [number, number][] = [];
  const x0 = -w / 2;
  const y0 = -h / 2;
  const arc = (cx: number, cy: number, a0: number) => {
    for (let s = 0; s <= 8; s++) {
      const a = a0 + (s / 8) * (Math.PI / 2);
      out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
  };
  out.push([0, y0]);
  arc(x0 + w - r, y0 + r, -Math.PI / 2);
  arc(x0 + w - r, y0 + h - r, 0);
  arc(x0 + r, y0 + h - r, Math.PI / 2);
  arc(x0 + r, y0 + r, Math.PI);
  return out;
}

function star(R: number, inner = 0.42, points = 8): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < points * 2; i++) {
    const a = (i / (points * 2)) * TAU - Math.PI / 2;
    const r = i % 2 ? R * inner : R;
    out.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return out;
}

/** A Moorish horseshoe arch filling the box: jambs from the bottom, over the top. */
function arch(b: Rect): [number, number][] {
  const a = b.w / 2;
  const R = a * 1.13;
  const cx = b.x + a;
  const cy = b.y + R;
  const out: [number, number][] = [[b.x, b.y + b.h]];
  const c = -a / R;
  const s = Math.sqrt(1 - c * c);
  const t0 = Math.atan2(s, c);
  const t1 = Math.atan2(s, -c) + TAU;
  for (let i = 0; i <= 90; i++) {
    const th = t0 + ((t1 - t0) * i) / 90;
    // a whisper of a point at the crown, as in the arches of Fès
    const crown = Math.pow(Math.max(0, -Math.sin(th)), 14) * R * 0.07;
    out.push([cx + Math.cos(th) * R, cy + Math.sin(th) * R - crown]);
  }
  out.push([b.x + b.w, b.y + b.h]);
  return out;
}

/** A crescent, lit on the right: the moon's rim, then back along the terminator. */
function crescent(R: number): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i <= 60; i++) {
    const th = -Math.PI / 2 + (Math.PI * i) / 60;
    out.push([Math.cos(th) * R, Math.sin(th) * R]);
  }
  for (let i = 59; i > 0; i--) {
    const th = -Math.PI / 2 + (Math.PI * i) / 60;
    out.push([Math.cos(th) * R * 0.38, Math.sin(th) * R]);
  }
  return out;
}

function viewport() {
  return { vw: window.innerWidth, vh: window.innerHeight };
}

/** The six threads' paths for a formation. */
function strands(f: Formation): Strand[] {
  const { vw, vh } = viewport();
  const cx = vw / 2;
  const cy = vh / 2;
  const mk = (at: At, r: number, k: number, n: number, w = 1): Strand => ({ at, r, k, n, len: 0, w });
  const fixed = (p: ReturnType<typeof poly>, ox: number, oy: number, z = 0, rot = 0, wob = 0): At => {
    const c = Math.cos(rot);
    const s = Math.sin(rot);
    return (u, t, o) => {
      read(p, u, o);
      const x = o.x * c - o.y * s;
      const y = o.x * s + o.y * c;
      o.x = ox + x;
      o.y = oy + y;
      o.z = z + (wob ? Math.sin(u * 11 + t * 1.1) * wob : 0);
    };
  };
  const out: Strand[] = [];

  switch (f.kind) {
    case "far": {
      // out of sight, deep behind the screen, each from its own direction
      for (let i = 0; i < T; i++) {
        const a = (i / T) * TAU + 0.4;
        out.push(
          mk((u, t, o) => {
            o.x = cx + Math.cos(a) * vw * (0.9 + u * 0.6);
            o.y = cy + Math.sin(a) * vh * (0.9 + u * 0.6);
            o.z = 2600 + u * 1800;
          }, 0, 0, 1),
        );
      }
      break;
    }
    case "vortex": {
      // a slow whirl around the middle of the screen, in depth
      const R = Math.min(vw, vh) * 0.34;
      for (let i = 0; i < T; i++) {
        const ph = (i / T) * TAU;
        out.push(
          mk((u, t, o) => {
            const th = u * TAU * 1.6 + t * 0.55 + ph;
            const rr = R * (0.45 + 0.55 * Math.sin(u * Math.PI)) * (1 + 0.06 * Math.sin(t * 0.7 + i));
            o.x = cx + Math.cos(th) * rr;
            o.y = cy + (u - 0.5) * vh * 0.62 + Math.sin(th * 0.5 + i) * 12;
            o.z = Math.sin(th) * rr * 1.3;
          }, 0, 0, 1),
        );
      }
      break;
    }
    case "arrival": {
      // The opening. Six comets spiral up out of the dark, each trailing
      // light; they close in and twist into one gold cord, and its tip runs
      // round the envelope's outline, laying the border in a single stroke.
      const r = f.rect;
      const T2 = 2.3; // the cord reaches the border
      const T3 = 3.85; // and has gone all the way round
      const TRAIL = 0.78; // s of history a comet's tail shows
      const edgeP = poly(roundRect(r.w, r.h, 4), true);
      const rot = (f.rot * Math.PI) / 180;
      const rc = Math.cos(rot);
      const rs = Math.sin(rot);
      const ox = r.x + r.w / 2;
      const oy = r.y + r.h / 2;
      const p0x = ox + (r.h / 2) * rs;
      const p0y = oy - (r.h / 2) * rc;
      const Rm = Math.min(vw * 0.5, vh * 0.62, 520);
      const smooth = (a: number, b: number, x: number) => {
        const q = clamp((x - a) / (b - a));
        return q * q * (3 - 2 * q);
      };
      const lay = (tau: number) => 0.5 - 0.5 * Math.cos(Math.PI * clamp((tau - T2) / (T3 - T2)));
      // the cord's centre line, as the history of its tip
      const centre = (tau: number, o: V) => {
        if (tau <= T2) {
          const q = clamp(tau / T2);
          const th = 0.9 + tau * 2.9;
          const R = Rm * (0.3 + 0.7 * Math.pow(Math.sin(Math.PI * Math.min(1, q * 0.92)), 0.7)) * (1 - smooth(0.6, 1, q));
          const k = smooth(0.5, 1, q);
          o.x = cx + Math.cos(th) * R + (p0x - cx) * k;
          o.y = cy + Math.sin(th) * R * 0.72 + (p0y - cy) * k;
          o.z = 2300 * Math.pow(1 - q, 1.6);
        } else {
          read(edgeP, lay(tau), o);
          const x = o.x;
          const y = o.y;
          o.x = ox + x * rc - y * rs;
          o.y = oy + x * rs + y * rc;
          o.z = 0;
        }
      };
      const span = (e: number) => {
        const head = Math.min(e, T3);
        return [head, Math.max(0, Math.min(head - TRAIL, T2))];
      };
      const A: V = { x: 0, y: 0, z: 0 };
      const B: V = { x: 0, y: 0, z: 0 };
      for (let i = 0; i < T; i++) {
        const strand = mk((u, t, o, e) => {
          const [head, tail] = span(e);
          const tau = head - u * (head - tail);
          centre(tau, o);
          centre(tau + 0.012, B);
          centre(Math.max(0, tau - 0.012), A);
          let tx = B.x - A.x;
          let ty = B.y - A.y;
          let tz = B.z - A.z;
          const tl = Math.hypot(tx, ty, tz) || 1;
          tx /= tl;
          ty /= tl;
          tz /= tl;
          // a frame around the line: one normal in the screen's plane, one across it
          let nx = ty;
          let ny = -tx;
          const nl = Math.hypot(nx, ny);
          if (nl < 1e-3) {
            nx = 1;
            ny = 0;
          } else {
            nx /= nl;
            ny /= nl;
          }
          const bx = -tz * ny;
          const by = tz * nx;
          const bz = tx * ny - ty * nx;
          // spread wide while far, then twisted tight into one cord
          const rho = 2.3 + 140 * (1 - smooth(1.1, T2, tau));
          const along = tau > T2 ? lay(tau) * edgeP.len : 0;
          const a = (i / T) * TAU + tau * 4.2 + (along * TAU) / PITCH + t * 0.9;
          const c = Math.cos(a) * rho;
          const sn = Math.sin(a) * rho;
          o.x += nx * c + bx * sn;
          o.y += ny * c + by * sn;
          o.z += bz * sn * 2.2;
        }, 0, 0, 1, 0.95);
        strand.direct = true;
        strand.until = T3 + 0.6;
        strand.glow = (u, e) => {
          const [head, tail] = span(e);
          const tau = head - u * (head - tail);
          if (tau >= T2) return 1;
          return Math.pow(clamp(1 - (head - tau) / TRAIL), 1.3);
        };
        strand.head = (e) => (e < T3 ? clamp(e / 0.4) : clamp(1 - (e - T3) / 0.5));
        out.push(strand);
      }
      break;
    }
    case "envelope": {
      // one cord of all six threads, along the envelope's edge
      const r = f.rect;
      const p = poly(roundRect(r.w, r.h, 4), true);
      const at = fixed(p, r.x + r.w / 2, r.y + r.h / 2, 0, (f.rot * Math.PI) / 180);
      for (let i = 0; i < T; i++) out.push(mk(at, 2.3, i, T, 0.9));
      break;
    }
    case "halo": {
      // rings orbiting the letter, each on its own slowly rocking tilt
      const r = f.rect;
      const ax = (r.w / 2) * 1.32 + 18;
      const ay = (r.h / 2) * 1.32 + 18;
      for (let i = 0; i < T; i++) {
        const k = 1 + i * 0.022;
        out.push(
          mk((u, t, o) => {
            const th = u * TAU + (i % 2 ? 1 : -1) * t * 0.05;
            const g = Math.sin(t * 0.32 + i * 1.3) * 0.3;
            const x = Math.cos(th) * ax * k;
            const y = Math.sin(th) * ay * k;
            o.x = r.x + r.w / 2 + x;
            o.y = r.y + r.h / 2 + y * Math.cos(g);
            o.z = y * Math.sin(g) + x * Math.sin(g * 0.6) * 0.4;
          }, 0, 0, 1, 0.8),
        );
      }
      break;
    }
    case "medallion": {
      // the eight-pointed star of the emblem: two squares, turning very slowly
      const r = f.rect;
      const side = Math.max(r.w, r.h) * 1.06;
      const sq = poly(roundRect(side, side, side * 0.035), true);
      const ox = r.x + r.w / 2;
      const oy = r.y + r.h / 2;
      for (let i = 0; i < T; i++) {
        const base = i < 3 ? 0 : Math.PI / 4;
        out.push(
          mk((u, t, o) => {
            read(sq, u, o);
            const a = base + t * 0.035;
            const c = Math.cos(a);
            const s = Math.sin(a);
            const x = o.x * c - o.y * s;
            const y = o.x * s + o.y * c;
            const tilt = Math.sin(t * 0.4) * 0.22;
            o.x = ox + x * Math.cos(tilt * 0.6);
            o.y = oy + y * Math.cos(tilt);
            o.z = y * Math.sin(tilt) + x * Math.sin(tilt * 0.6);
          }, 1.6, i % 3, 3),
        );
      }
      break;
    }
    case "page": {
      // a double cord around the page
      const r = f.rect;
      const outer = poly(roundRect(r.w, r.h, 6), true);
      const inner = poly(roundRect(r.w - 16, r.h - 16, 3), true);
      const ox = r.x + r.w / 2;
      const oy = r.y + r.h / 2;
      for (let i = 0; i < T; i++) out.push(mk(fixed(i < 3 ? outer : inner, ox, oy, 0, 0, 2), i < 3 ? 1.7 : 1.1, i % 3, 3, i < 3 ? 1 : 0.75));
      break;
    }
    case "garland": {
      // the line the photographs hang from, and a second one further back
      const r = f.rect;
      for (let i = 0; i < T; i++) {
        const front = i < 3;
        out.push(
          mk((u, t, o) => {
            const x = -24 + u * (vw + 48);
            const q = clamp(x / vw);
            const sag = front ? r.h : r.h * 1.35;
            o.x = x;
            o.y = (front ? r.y : r.y - 30) + sag * 4 * q * (1 - q) + (front ? 0 : Math.sin(t * 0.6 + u * 4) * 5);
            o.z = front ? 0 : 160 + Math.sin(t * 0.5 + u * 3) * 20;
          }, front ? 1.7 : 1.3, i % 3, 3, front ? 1 : 0.8),
        );
      }
      break;
    }
    case "rings": {
      // two rings, linked, rocking gently in space
      const r = f.rect;
      const R = (Math.min(r.w, r.h) / 2) * 0.86;
      const ox = r.x + r.w / 2;
      const oy = r.y + r.h / 2;
      for (let i = 0; i < T; i++) {
        const side = i < 3 ? -1 : 1;
        out.push(
          mk((u, t, o) => {
            const th = u * TAU;
            const b = side * (0.62 + Math.sin(t * 0.35) * 0.12);
            const x = Math.cos(th) * R;
            const y = Math.sin(th) * R;
            o.x = ox + side * R * 0.24 + x * Math.cos(b);
            o.y = oy + y;
            o.z = x * Math.sin(b);
          }, 1.8, i % 3, 3),
        );
      }
      break;
    }
    case "arch": {
      const r = f.rect;
      const outer = poly(arch(r), false);
      const inner = poly(arch({ x: r.x + 12, y: r.y + 12, w: r.w - 24, h: r.h - 12 }), false);
      for (let i = 0; i < T; i++) out.push(mk(fixed(i < 3 ? outer : inner, 0, 0, i < 3 ? 0 : -20, 0, 2), i < 3 ? 1.8 : 1.1, i % 3, 3, i < 3 ? 1 : 0.75));
      break;
    }
    case "night": {
      // a crescent moon and three stars in the sky above the evening
      const r = f.rect;
      const R = Math.min(r.h * 0.42, r.w * 0.16);
      const moon = poly(crescent(R), true);
      const mx = r.x + r.w * 0.72;
      const my = r.y + r.h * 0.48;
      const spots: [number, number, number][] = [
        [0.2, 0.36, 0.11],
        [0.36, 0.82, 0.07],
        [0.92, 0.12, 0.06],
      ];
      for (let i = 0; i < T; i++) {
        if (i < 3) out.push(mk(fixed(moon, mx, my, 0, -0.35, 1.5), 1.6, i, 3));
        else {
          const [fx, fy, fs] = spots[i - 3];
          const s = poly(star(Math.min(r.w, r.h * 2.4) * fs, 0.38), true);
          out.push(
            mk((u, t, o) => {
              read(s, u, o);
              const k = 1 + Math.sin(t * 1.3 + i * 2) * 0.08;
              const a = t * 0.08 * (i % 2 ? 1 : -1);
              const x = o.x * Math.cos(a) - o.y * Math.sin(a);
              const y = o.x * Math.sin(a) + o.y * Math.cos(a);
              o.x = r.x + r.w * fx + x * k;
              o.y = r.y + r.h * fy + y * k;
              o.z = 0;
            }, 0, 0, 1, 0.9),
          );
        }
      }
      break;
    }
    case "knot": {
      // an infinity loop, the bow of the story, with two loose ends
      const r = f.rect;
      const A = r.w / 2;
      const ox = r.x + r.w / 2;
      const oy = r.y + r.h * 0.42;
      for (let i = 0; i < T; i++) {
        if (i < 3) {
          out.push(
            mk((u, t, o) => {
              const th = u * TAU;
              const d = 1 + Math.sin(th) ** 2;
              o.x = ox + (A * Math.cos(th)) / d;
              o.y = oy + (A * Math.sin(th) * Math.cos(th)) / d;
              o.z = Math.sin(th) * A * 0.4 + Math.sin(t * 0.5) * 6;
            }, 1.8, i, 3),
          );
        } else if (i < 5) {
          const side = i === 3 ? -1 : 1;
          out.push(
            mk((u, t, o) => {
              const sway = Math.sin(t * 0.8 + side) * 4 * u;
              o.x = ox + side * (u * A * 0.42 + Math.sin(u * Math.PI) * A * 0.12) + sway;
              o.y = oy + u * r.h * 0.55;
              o.z = 0;
            }, 1.2, 0, 2),
          );
        } else {
          // the sixth twists around the knot's middle
          out.push(
            mk((u, t, o) => {
              const th = u * TAU * 2 + t * 0.6;
              o.x = ox + Math.cos(th) * 7;
              o.y = oy + (u - 0.5) * 16;
              o.z = Math.sin(th) * 7;
            }, 0, 0, 1, 0.9),
          );
        }
      }
      break;
    }
    case "coil": {
      // one loop of the thread for each guest, strung along a line
      const r = f.rect;
      const n = Math.max(1, Math.min(12, Math.round(f.n)));
      const R = Math.min(r.h * 0.4, ((r.w * 0.78) / n) * 0.62 + 6);
      const d = Math.min(R * 1.5, (r.w * 0.78) / n);
      const ox = r.x + r.w / 2;
      const oy = r.y + r.h / 2;
      const pts: [number, number][] = [];
      const tail = r.w * 0.11;
      const x0 = -(d * n) / 2;
      pts.push([x0 - tail, R]);
      const steps = 48 * n;
      for (let i = 0; i <= steps; i++) {
        const th = -Math.PI + (i / steps) * TAU * n;
        // a prolate cycloid: the thread runs on, turns back on itself, runs on
        pts.push([x0 + (d * (th + Math.PI)) / TAU - R * 0.92 * Math.sin(th), -R * Math.cos(th)]);
      }
      pts.push([x0 + d * n + tail, R]);
      const p = poly(pts, false, 240 * n + 240);
      for (let i = 0; i < T; i++) {
        out.push(
          mk((u, t, o) => {
            read(p, u, o);
            const g = Math.sin(t * 0.45) * 0.28;
            const x = o.x;
            o.x = ox + x * Math.cos(g);
            o.y = oy + o.y + Math.sin(t * 0.9 + x * 0.04) * 1.5;
            o.z = x * Math.sin(g);
          }, 2.1, i, T, 0.9),
        );
      }
      break;
    }
    case "door": {
      // a horseshoe doorway, and a little star lantern swaying inside it
      const r = f.rect;
      const h = r.h;
      const w = h * 0.66;
      const b = { x: r.x + (r.w - w) / 2, y: r.y, w, h };
      const outer = poly(arch(b), false);
      const inner = poly(arch({ x: b.x + 7, y: b.y + 7, w: b.w - 14, h: b.h - 7 }), false);
      const cx0 = b.x + w / 2;
      const top = b.y + h * 0.16;
      const drop = h * 0.36;
      const SR = h * 0.085;
      const lamp = poly(
        [[0, 0] as [number, number], [0, drop - SR] as [number, number], ...star(SR, 0.42).map(([x, y]) => [x, y + drop] as [number, number]), [0, drop - SR] as [number, number]],
        false,
      );
      for (let i = 0; i < T; i++) {
        if (i < 3) out.push(mk(fixed(outer, 0, 0, 0, 0, 1.5), 1.6, i, 3));
        else if (i < 5) out.push(mk(fixed(inner, 0, 0, -16, 0, 1.5), 1, i - 3, 2, 0.75));
        else
          out.push(
            mk((u, t, o) => {
              read(lamp, u, o);
              const a = Math.sin(t * 1.1) * 0.14;
              const x = o.x * Math.cos(a) - o.y * Math.sin(a);
              const y = o.x * Math.sin(a) + o.y * Math.cos(a);
              o.x = cx0 + x;
              o.y = top + y;
              o.z = -8;
            }, 0, 0, 1, 0.9),
          );
      }
      break;
    }
    case "tagine": {
      // a tagine: the tall conical lid with its knob, the dish, a wisp of steam
      const r = f.rect;
      const s = r.h * 0.9;
      const ox = r.x + r.w / 2;
      const oy = r.y + r.h * 0.66;
      const lid: [number, number][] = [];
      const side = (sgn: number, up: boolean) => {
        for (let i = 0; i <= 32; i++) {
          const p = up ? i / 32 : 1 - i / 32;
          // concave, like the clay cones of Fès
          lid.push([sgn * (0.41 * s * Math.pow(1 - p, 1.6) + 0.03 * s * p), 0.1 * s - 0.58 * s * p]);
        }
      };
      side(-1, true);
      for (let i = 0; i <= 24; i++) {
        const a = Math.PI / 2 + Math.PI * 0.2 + (i / 24) * (TAU - Math.PI * 0.4);
        // the knob: a small ball, round from below the left to below the right
        lid.push([Math.cos(a) * 0.055 * s, -0.48 * s - 0.05 * s + Math.sin(a) * 0.055 * s]);
      }
      side(1, false);
      const dish: [number, number][] = [];
      for (let i = 0; i <= 30; i++) {
        const x = -0.6 + (1.2 * i) / 30;
        dish.push([x * s, 0.1 * s + 0.13 * s * Math.pow(Math.max(0, 1 - Math.pow(x / 0.6, 2)), 0.5)]);
      }
      dish.push([0.64 * s, 0.09 * s]);
      dish.push([-0.64 * s, 0.09 * s]);
      const L = poly(lid, true);
      const D = poly(dish, true);
      const tilt = (o: V, t: number, z0: number) => {
        const g = Math.sin(t * 0.4) * 0.3;
        const x = o.x;
        o.x = ox + x * Math.cos(g);
        o.y = oy + o.y;
        o.z = z0 + x * Math.sin(g);
      };
      for (let i = 0; i < T; i++) {
        if (i < 3) out.push(mk((u, t, o) => (read(L, u, o), tilt(o, t, 0)), 1.5, i, 3));
        else if (i < 5) out.push(mk((u, t, o) => (read(D, u, o), tilt(o, t, 0)), 1.2, i - 3, 2, 0.85));
        else
          out.push(
            mk((u, t, o) => {
              // a short wisp curling up beside the knob
              o.x = 0.1 * s + Math.sin(u * 5.5 - t * 1.4) * 0.05 * s * (0.4 + u) + u * 0.05 * s;
              o.y = -0.5 * s - u * 0.3 * s;
              tilt(o, t, 0);
            }, 0, 0, 1, 0.55),
          );
      }
      break;
    }
    case "letter": {
      // a small envelope, its flap, and the wax seal where the flap meets
      const r = f.rect;
      const H = r.h * 0.78;
      const W = H * 1.5;
      const ox = r.x + r.w / 2;
      const oy = r.y + r.h / 2;
      const body = poly(roundRect(W, H, 3), true);
      const flap = poly(
        [
          [-W / 2, -H / 2],
          [0, H * 0.12],
          [W / 2, -H / 2],
        ],
        false,
      );
      const seal = poly(star(H * 0.13, 0.62), true);
      const rock = (o: V, t: number, x0: number, y0: number, z0: number) => {
        const g = Math.sin(t * 0.5) * 0.22;
        const x = o.x + x0;
        const y = o.y + y0;
        o.x = ox + x * Math.cos(g);
        o.y = oy + y;
        o.z = z0 + x * Math.sin(g) + y * Math.sin(g * 0.5) * 0.5;
      };
      for (let i = 0; i < T; i++) {
        if (i < 3) out.push(mk((u, t, o) => (read(body, u, o), rock(o, t, 0, 0, 0)), 1.5, i, 3));
        else if (i < 5) out.push(mk((u, t, o) => (read(flap, u, o), rock(o, t, 0, 0, -4)), 1.1, i - 3, 2, 0.85));
        else out.push(mk((u, t, o) => (read(seal, u, o), rock(o, t, 0, H * 0.12, -10)), 0, 0, 1, 1));
      }
      break;
    }
  }

  // measure each path, so braids twist at the same pitch whatever their size
  const o = { x: 0, y: 0, z: 0 };
  for (const s of out) {
    let len = 0;
    let px = 0;
    let py = 0;
    for (let i = 0; i <= 64; i++) {
      s.at(i / 64, 0, o, 99);
      if (i) len += Math.hypot(o.x - px, o.y - py);
      px = o.x;
      py = o.y;
    }
    s.len = len;
  }
  return out;
}


/* ── embroidery: finer work the needle sews once the threads have settled ─ */

/** A run of stitches along a path, or a French knot. Sewn in order, by a needle. */
type Stitch = {
  xs: Float32Array;
  ys: Float32Array;
  /** Seconds after the threads arrive that the needle starts, and how long it sews. */
  delay: number;
  dur: number;
  /** Stitch and gap, px. */
  dash: [number, number];
  w: number;
  /** A French knot: a raised dot of thread at (xs[0], ys[0]), radius `w`. */
  knot?: boolean;
};

const SEW = 1.25; // s after a formation is asked for that the needle starts

function sew(pts: [number, number][], closed: boolean, delay: number, dur: number, dash: [number, number] = [3.4, 2.4], w = 1.15): Stitch {
  let len = 0;
  for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  const p = poly(pts, closed, Math.max(12, Math.min(900, Math.round(len / 1.5))));
  return { xs: p.xs, ys: p.ys, delay, dur, dash, w };
}
const knot = (x: number, y: number, delay: number, r = 1.9): Stitch => ({
  xs: Float32Array.of(x),
  ys: Float32Array.of(y),
  delay,
  dur: 0.25,
  dash: [0, 0],
  w: r,
  knot: true,
});
const at = (pts: [number, number][], ox: number, oy: number, rot = 0): [number, number][] => {
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  return pts.map(([x, y]) => [ox + x * c - y * s, oy + x * s + y * c]);
};
const circle = (R: number, n = 96, ry = R): [number, number][] =>
  Array.from({ length: n }, (_, i) => [Math.cos((i / n) * TAU) * R, Math.sin((i / n) * TAU) * ry] as [number, number]);
/** The emblem's star in small: two squares, turned an eighth apart. */
const rosette = (x: number, y: number, R: number, delay: number): Stitch[] => [
  sew(at(roundRect(R * 1.42, R * 1.42, 0.5), x, y), true, delay, 0.45, [1.6, 1.1], 1),
  sew(at(roundRect(R * 1.42, R * 1.42, 0.5), x, y, Math.PI / 4), true, delay + 0.2, 0.45, [1.6, 1.1], 1),
  knot(x, y, delay + 0.6, 1.6),
];

/** A Moorish polylobed arch: the horseshoe, scalloped into lobes along its curve. */
function lobedArch(b: Rect, lobes: number, depth: number): [number, number][] {
  const a = b.w / 2;
  const R = a * 1.13;
  const cx = b.x + a;
  const cy = b.y + R;
  const c = -a / R;
  const sn = Math.sqrt(1 - c * c);
  const t0 = Math.atan2(sn, c);
  const t1 = Math.atan2(sn, -c) + TAU;
  const out: [number, number][] = [[b.x, b.y + b.h]];
  const N = 260;
  for (let i = 0; i <= N; i++) {
    const th = t0 + ((t1 - t0) * i) / N;
    const rr = R - depth * (1 - Math.abs(Math.sin((i / N) * lobes * Math.PI)));
    out.push([cx + Math.cos(th) * rr, cy + Math.sin(th) * rr]);
  }
  out.push([b.x + b.w, b.y + b.h]);
  return out;
}

/** The embroidery that goes with a formation, in screen px. */
function embroidery(f: Formation): Stitch[] {
  const out: Stitch[] = [];
  switch (f.kind) {
    case "medallion": {
      // a sun of stitched rays around the turning star, French knots between
      const r = f.rect;
      const side = Math.max(r.w, r.h) * 1.06;
      const ox = r.x + r.w / 2;
      const oy = r.y + r.h / 2;
      out.push(sew(at(circle(side * 0.74), ox, oy), true, 0, 1.9, [2.6, 3]));
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * TAU - Math.PI / 2;
        const r0 = side * 0.79;
        const r1 = side * (i % 2 ? 0.86 : 0.93);
        out.push(
          sew(
            [
              [ox + Math.cos(a) * r0, oy + Math.sin(a) * r0],
              [ox + Math.cos(a) * r1, oy + Math.sin(a) * r1],
            ],
            false,
            0.9 + i * 0.07,
            0.3,
            [2.8, 1.8],
          ),
        );
      }
      for (let i = 0; i < 8; i++) {
        const a = ((i + 0.5) / 8) * TAU - Math.PI / 2;
        out.push(knot(ox + Math.cos(a) * side * 0.62, oy + Math.sin(a) * side * 0.62, 2.1 + i * 0.06));
      }
      break;
    }
    case "page": {
      // rosettes on the inner frame's corners, and tie-points along its sides
      const r = f.rect;
      const x0 = r.x + 8;
      const y0 = r.y + 8;
      const x1 = r.x + r.w - 8;
      const y1 = r.y + r.h - 8;
      const R = 8.5;
      [
        [x0, y0],
        [x1, y0],
        [x1, y1],
        [x0, y1],
      ].forEach(([x, y], i) => out.push(...rosette(x, y, R, i * 0.25)));
      // a little crowning star at the top and bottom middles
      out.push(...rosette(r.x + r.w / 2, r.y, 6.5, 1.1), ...rosette(r.x + r.w / 2, r.y + r.h, 6.5, 1.25));
      for (const q of [0.25, 0.75]) {
        out.push(knot(r.x + r.w * q, y0, 1.5), knot(r.x + r.w * q, y1, 1.6));
      }
      for (const q of [0.33, 0.66]) {
        out.push(knot(x0, r.y + r.h * q, 1.7), knot(x1, r.y + r.h * q, 1.8));
      }
      break;
    }
    case "rings": {
      // a stitched orbit around the two rings, and two small sparkles
      const r = f.rect;
      const R = (Math.min(r.w, r.h) / 2) * 0.86;
      const ox = r.x + r.w / 2;
      const oy = r.y + r.h / 2;
      const { vw } = viewport();
      const rx = Math.min(R * 1.45, vw / 2 - 10);
      out.push(sew(at(circle(rx, 140, R * 1.12), ox, oy, -0.12), true, 0, 2.2, [1.4, 4.2], 1.1));
      for (const sx of [-1, 1]) {
        const x = ox + sx * R * 1.28;
        const y = oy - R * 0.92;
        const k = R * 0.09;
        out.push(
          sew([[x - k, y], [x + k, y]], false, 1.2 + (sx + 1) * 0.15, 0.25, [k * 2, 0], 1.1),
          sew([[x, y - k], [x, y + k]], false, 1.3 + (sx + 1) * 0.15, 0.25, [k * 2, 0], 1.1),
          knot(x, y, 1.55 + (sx + 1) * 0.15, 1.5),
        );
      }
      break;
    }
    case "arch": {
      // the polylobed inner arch, a keystone star, and knots at the springing
      const r = f.rect;
      const b = { x: r.x + 21, y: r.y + 21, w: r.w - 42, h: r.h - 21 };
      const lobes = 9;
      const depth = Math.max(7, r.w * 0.034);
      out.push(sew(lobedArch(b, lobes, depth), false, 0, 2.6, [3.4, 1.9], 1.35));
      // a knot at each cusp, where two lobes meet
      {
        const a = b.w / 2;
        const R = a * 1.13;
        const c = -a / R;
        const sn = Math.sqrt(1 - c * c);
        const t0 = Math.atan2(sn, c);
        const t1 = Math.atan2(sn, -c) + TAU;
        for (let k = 1; k < lobes; k++) {
          const th = t0 + ((t1 - t0) * k) / lobes;
          out.push(knot(b.x + a + Math.cos(th) * (R - depth), b.y + R + Math.sin(th) * (R - depth), 0.4 + (2.2 * k) / lobes, 1.7));
        }
      }
      out.push(...rosette(r.x + r.w / 2, r.y + 6, 5.5, 1.3));
      const a = r.w / 2;
      const spring = r.y + a * 1.13;
      for (const x of [r.x + 6, r.x + r.w - 6]) out.push(knot(x, spring, 2.1, 2.2));
      break;
    }
    case "night": {
      // the constellation: the stars joined by fine stitches, and a scatter of small ones
      const r = f.rect;
      const spots: [number, number][] = [
        [0.2, 0.36],
        [0.36, 0.82],
        [0.92, 0.12],
      ];
      const P = spots.map(([fx, fy]) => [r.x + r.w * fx, r.y + r.h * fy] as [number, number]);
      out.push(sew([P[1], P[0], [r.x + r.w * 0.5, r.y + r.h * 0.1], P[2]], false, 0, 2.2, [1.3, 3.6], 0.9));
      const extra: [number, number][] = [
        [0.06, 0.7],
        [0.5, 0.1],
        [0.58, 0.95],
        [0.98, 0.62],
        [0.28, 0.05],
        [0.12, 0.98],
      ];
      extra.forEach(([fx, fy], i) => out.push(knot(r.x + r.w * fx, r.y + r.h * fy, 0.6 + i * 0.22, i === 1 ? 1.9 : 1.3)));
      break;
    }
    case "knot": {
      // beads on the loose ends, and a stitched loop of light around the bow
      const r = f.rect;
      const A = r.w / 2;
      const ox = r.x + r.w / 2;
      const oy = r.y + r.h * 0.42;
      for (const side of [-1, 1]) out.push(knot(ox + side * A * 0.42, oy + r.h * 0.55, 0.9, 2.4));
      out.push(sew(at(circle(A * 1.22, 120, r.h * 0.62), ox, oy + r.h * 0.04), true, 0, 2, [1.3, 4], 0.9));
      break;
    }
    case "door": {
      // a little zellige diamond under the lantern, and knots at the threshold
      const r = f.rect;
      const w = r.h * 0.66;
      const x0 = r.x + (r.w - w) / 2;
      const cy = r.y + r.h * 0.8;
      const d = r.h * 0.07;
      out.push(sew(at(roundRect(d, d, 0.3), r.x + r.w / 2, cy, Math.PI / 4), true, 0.3, 0.5, [1.4, 1], 1));
      out.push(knot(x0 + 3, r.y + r.h, 0.8), knot(x0 + w - 3, r.y + r.h, 0.9));
      break;
    }
  }
  return out;
}

/* ── the canvas ─────────────────────────────────────────────────────────── */

export function ThreadField({ still = false }: { still?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = canvas.current;
    const ctx = cv?.getContext("2d");
    if (!cv || !ctx) return;

    let w = 0;
    let h = 0;
    let dpr = 1;
    const size = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
      cv.style.width = `${w}px`;
      cv.style.height = `${h}px`;
    };
    size();

    // where each point of each thread is now, and where it set out from
    const pos = Array.from({ length: T }, () => new Float32Array(P * 3));
    const from = Array.from({ length: T }, () => new Float32Array(P * 3));
    // everything flies in from far away the first time
    let current = strands({ kind: "far" });
    // the needlework of the current formation, and of the one being left
    let sewn: Stitch[] = [];
    let unsewn: Stitch[] = [];
    let unsewnAt = 0;
    let sewnUntil = 0; // seconds after `born` when the needle is done
    let rev = -1;
    let born = 0; // when the current formation was asked for
    let spin = 1;
    let alpha = state.alpha;
    let alphaFrom = alpha;
    let alphaTo = alpha;
    let alphaAt = 0;
    let alphaDur = 0.8;
    const t0 = performance.now();
    const o: V = { x: 0, y: 0, z: 0 };
    const a: V = { x: 0, y: 0, z: 0 };
    const b: V = { x: 0, y: 0, z: 0 };
    let onState = () => {};

    // first placement: wherever the first formation is
    function place(t: number) {
      for (let i = 0; i < T; i++) {
        const s = current[i];
        for (let j = 0; j < P; j++) {
          s.at(j / (P - 1), t, o, 0);
          pos[i][j * 3] = o.x;
          pos[i][j * 3 + 1] = o.y;
          pos[i][j * 3 + 2] = o.z;
        }
      }
    }
    place(0);

    const sync = (now: number) => {
      if (state.rev !== rev) {
        rev = state.rev;
        for (let i = 0; i < T; i++) from[i].set(pos[i]);
        current = strands(state.form);
        unsewn = sewn;
        unsewnAt = now;
        sewn = embroidery(state.form);
        sewnUntil = SEW + sewn.reduce((m, st) => Math.max(m, st.delay + st.dur), 0);
        born = now;
        spin = -spin;
        if (still) place(0);
      }
      if (state.alpha !== alphaTo) {
        alphaFrom = alpha;
        alphaTo = state.alpha;
        alphaAt = now;
        alphaDur = still ? 0.01 : state.alphaDur;
      }
    };

    const resize = () => {
      size();
      // the formation depends on the screen: rebuild it in place
      current = strands(state.form);
      sewn = embroidery(state.form);
      unsewn = [];
      place((performance.now() - t0) / 1000);
      for (let i = 0; i < T; i++) from[i].set(pos[i]);
      born = -1e9;
      onState();
    };
    window.addEventListener("resize", resize);

    let raf = 0;
    let last = 0;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      // a still frame needs no more than ~30 fps of shimmer
      const busy = current.reduce((m, st) => Math.max(m, st.until ?? 0), 0);
      const settled = now - born > Math.max(3200, sewnUntil * 1000 + 300, busy * 1000) && now - unsewnAt > 600 && alpha === alphaTo;
      if (settled && now - last < 30) return;
      last = now;
      sync(now);
      const t = (now - t0) / 1000;
      const e = (now - born) / 1000;

      alpha = still ? alphaTo : alphaFrom + (alphaTo - alphaFrom) * ease(clamp((now - alphaAt) / 1000 / alphaDur));

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      if (alpha < 0.004) return;

      const dark = state.tone === "dark";
      const cx = w / 2;
      const cy = h / 2;
      const shift = state.shift;

      for (let i = 0; i < T; i++) {
        const s = current[i];
        const pi = pos[i];
        const fr = from[i];
        // the braid's own slow turning: the cord looks spun
        const flow = still ? 0 : t * 0.9;
        for (let j = 0; j < P; j++) {
          const u = j / (P - 1);
          const ee = still ? 99 : e;
          s.at(u, still ? 0 : t, o, ee);
          o.y -= shift;
          if (s.r > 0) {
            // offset from the cord's centre line, around it in 3D
            s.at(Math.max(0, u - 0.004), still ? 0 : t, a, ee);
            s.at(Math.min(1, u + 0.004), still ? 0 : t, b, ee);
            let tx = b.x - a.x;
            let ty = b.y - a.y;
            const tl = Math.hypot(tx, ty) || 1;
            tx /= tl;
            ty /= tl;
            const ang = (s.k / s.n) * TAU + (u * s.len * TAU) / PITCH + flow;
            const c = Math.cos(ang) * s.r;
            o.x += -ty * c;
            o.y += tx * c;
            o.z += Math.sin(ang) * s.r * 2.2;
          }
          // travelling: each point leaves a little after the one ahead of it
          let q = 1;
          if (!still && born > 0 && !s.direct) {
            q = clamp((e - i * 0.07 - u * 0.55) / 1.55);
          }
          if (q < 1) {
            const k = ease(q);
            const lift = Math.sin(Math.PI * q);
            let x = fr[j * 3] + (o.x - fr[j * 3]) * k;
            const y = fr[j * 3 + 1] + (o.y - fr[j * 3 + 1]) * k;
            let z = fr[j * 3 + 2] + (o.z - fr[j * 3 + 2]) * k + lift * 320;
            // and swings round through depth on its way
            const phi = lift * 0.85 * spin;
            const dx = x - cx;
            x = cx + dx * Math.cos(phi) - z * Math.sin(phi);
            z = dx * Math.sin(phi) + z * Math.cos(phi);
            pi[j * 3] = x;
            pi[j * 3 + 1] = y;
            pi[j * 3 + 2] = z;
          } else {
            pi[j * 3] = o.x;
            pi[j * 3 + 1] = o.y;
            pi[j * 3 + 2] = o.z;
          }
        }
      }


      // the embroidery: stitches with a raised sheen, sewn by a glinting needle
      const stitchBody = dark ? "rgb(206,176,116)" : "rgb(172,134,74)";
      const stitchShade = dark ? "rgba(0,0,0,0.45)" : "rgba(68,53,47,0.28)";
      const stitchLight = dark ? "rgba(255,240,205,0.85)" : "rgba(255,246,222,0.9)";
      const stitches = (list: Stitch[], fadeK: number, prog: (st: Stitch) => number) => {
        for (const st of list) {
          const p = prog(st);
          if (p <= 0) continue;
          if (st.knot) {
            const x = st.xs[0];
            const y = st.ys[0] - shift;
            const r = st.w * (0.4 + 0.6 * ease(p));
            ctx.globalAlpha = alpha * fadeK;
            ctx.fillStyle = stitchShade;
            ctx.beginPath();
            ctx.arc(x + 0.5, y + 0.9, r, 0, TAU);
            ctx.fill();
            ctx.fillStyle = stitchBody;
            ctx.beginPath();
            ctx.arc(x, y, r, 0, TAU);
            ctx.fill();
            ctx.fillStyle = stitchLight;
            ctx.beginPath();
            ctx.arc(x - r * 0.3, y - r * 0.35, r * 0.38, 0, TAU);
            ctx.fill();
            continue;
          }
          const n = st.xs.length - 1;
          const k = p * n;
          const end = Math.min(n, Math.floor(k));
          const f = k - end;
          const hx = end < n ? st.xs[end] + (st.xs[end + 1] - st.xs[end]) * f : st.xs[n];
          const hy = (end < n ? st.ys[end] + (st.ys[end + 1] - st.ys[end]) * f : st.ys[n]) - shift;
          ctx.setLineDash(st.dash);
          for (let pass = 0; pass < 3; pass++) {
            const dx = pass === 0 ? 0.5 : pass === 2 ? -0.25 : 0;
            const dy = pass === 0 ? 1 : pass === 2 ? -0.35 : 0;
            ctx.beginPath();
            ctx.moveTo(st.xs[0] + dx, st.ys[0] - shift + dy);
            for (let i = 1; i <= end; i++) ctx.lineTo(st.xs[i] + dx, st.ys[i] - shift + dy);
            ctx.lineTo(hx + dx, hy + dy);
            ctx.strokeStyle = pass === 0 ? stitchShade : pass === 1 ? stitchBody : stitchLight;
            ctx.lineWidth = pass === 2 ? st.w * 0.42 : st.w;
            ctx.globalAlpha = alpha * fadeK * (pass === 2 ? 0.8 : 1);
            ctx.stroke();
          }
          ctx.setLineDash([]);
          if (p < 1 && fadeK === 1 && !still) {
            // the needle: a point of light at the head of the seam
            const g = ctx.createRadialGradient(hx, hy, 0, hx, hy, 7);
            g.addColorStop(0, "rgba(255,248,226,0.95)");
            g.addColorStop(0.35, "rgba(246,222,160,0.45)");
            g.addColorStop(1, "rgba(246,222,160,0)");
            ctx.globalAlpha = alpha;
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(hx, hy, 7, 0, TAU);
            ctx.fill();
          }
        }
      };
      ctx.lineCap = "round";
      if (unsewn.length) {
        const k = 1 - (now - unsewnAt) / 450;
        if (k > 0) stitches(unsewn, k, () => 1);
        else unsewn = [];
      }
      stitches(sewn, 1, (st) => (still || born <= 0 ? 1 : clamp((e - SEW - st.delay) / st.dur)));
      ctx.globalAlpha = 1;

      // draw, thread by thread, in short runs so the width follows the depth
      const RUN = 8;
      const glow = dark ? "rgba(240,212,150,0.10)" : "rgba(68,53,47,0.11)";
      const body = dark ? [214, 186, 128] : [170, 132, 72];
      const shine = dark ? "rgba(255,243,212,0.75)" : "rgba(252,236,196,0.8)";
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      const ee = still ? 99 : e;
      for (let pass = 0; pass < 3; pass++) {
        for (let i = 0; i < T; i++) {
          const pi = pos[i];
          const sw = current[i].w;
          const bright = current[i].glow;
          const g = (t * 0.075 + i * 0.163) % 1.3; // where the glint runs along it
          for (let j = 0; j < P - 1; j += RUN) {
            const end = Math.min(P - 1, j + RUN);
            const zm = pi[((j + end) >> 1) * 3 + 2];
            const sc = F / (F + Math.max(-F * 0.7, zm));
            const depth = clamp(1 - zm / 2600, 0.15, 1.2);
            ctx.beginPath();
            for (let k = j; k <= end; k++) {
              const z = pi[k * 3 + 2];
              const ss = F / (F + Math.max(-F * 0.7, z));
              const X = cx + (pi[k * 3] - cx) * ss;
              const Y = cy + (pi[k * 3 + 1] - cy) * ss;
              if (pass === 0) {
                if (k === j) ctx.moveTo(X + (dark ? 0 : 0.8), Y + (dark ? 0 : 1.6));
                else ctx.lineTo(X + (dark ? 0 : 0.8), Y + (dark ? 0 : 1.6));
              } else if (k === j) ctx.moveTo(X, Y);
              else ctx.lineTo(X, Y);
            }
            const u = (j + RUN / 2) / P;
            const shown = bright ? bright(u, ee) : 1;
            if (shown < 0.01) continue;
            if (pass === 0) {
              ctx.strokeStyle = glow;
              ctx.lineWidth = (dark ? 4.5 : 1.8) * sc * sw;
              ctx.globalAlpha = alpha * depth * shown;
            } else if (pass === 1) {
              const lit = 0.82 + 0.18 * Math.sin(u * 40 + i);
              ctx.strokeStyle = `rgb(${(body[0] * lit) | 0},${(body[1] * lit) | 0},${(body[2] * lit) | 0})`;
              ctx.lineWidth = 1.25 * sc * sw;
              ctx.globalAlpha = alpha * Math.min(1, depth) * shown;
            } else {
              const d = Math.abs(u - g);
              const hot = d < 0.06 ? 1 - d / 0.06 : 0;
              ctx.strokeStyle = shine;
              ctx.lineWidth = 0.55 * sc * sw * (1 + hot * 0.8);
              ctx.globalAlpha = alpha * Math.min(1, depth) * (0.35 + hot * 0.65) * shown;
            }
            ctx.stroke();
          }
        }
      }
      // comet heads: a point of light at the tip of each thread
      for (let i = 0; i < T; i++) {
        const hd = current[i].head;
        const k = hd && !still ? hd(ee) : 0;
        if (k <= 0.01) continue;
        const z = pos[i][2];
        const ss = F / (F + Math.max(-F * 0.7, z));
        const X = cx + (pos[i][0] - cx) * ss;
        const Y = cy + (pos[i][1] - cy) * ss;
        const R = 13 * Math.max(0.4, ss);
        const g = ctx.createRadialGradient(X, Y, 0, X, Y, R);
        g.addColorStop(0, "rgba(255,250,232,0.95)");
        g.addColorStop(0.3, "rgba(246,222,160,0.5)");
        g.addColorStop(1, "rgba(246,222,160,0)");
        ctx.globalAlpha = alpha * k;
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(X, Y, R, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    onState = () => {
      if (still) {
        // no animation: draw once whenever something changes
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame((n) => {
          sync(n);
          alpha = alphaTo;
          born = -1e9;
          frame(n);
          cancelAnimationFrame(raf);
        });
      }
    };
    listeners.add(onState);
    const vis = () => {
      cancelAnimationFrame(raf);
      if (document.visibilityState === "visible" && !still) raf = requestAnimationFrame(frame);
    };
    document.addEventListener("visibilitychange", vis);
    if (still) onState();
    else raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      listeners.delete(onState);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", vis);
    };
  }, [still]);

  return <canvas ref={canvas} aria-hidden className="pointer-events-none fixed inset-0 z-[42]" />;
}
