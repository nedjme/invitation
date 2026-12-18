"use client";

import { useEffect, useRef } from "react";

/**
 * The gold threads that carry the guest through the invitation.
 *
 * Six silk threads live in a 3D space in front of the page and are drawn in
 * perspective on one canvas. They are always forming something: a whirl in
 * the dark, the border of the envelope, a frame for the letter, the line the
 * photos hang on, two rings, an arch, a crescent moon, a knot. When the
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
  | { kind: "envelope"; rect: Rect; rot: number }
  | { kind: "halo"; rect: Rect }
  | { kind: "medallion"; rect: Rect }
  | { kind: "page"; rect: Rect }
  | { kind: "garland"; rect: Rect }
  | { kind: "rings"; rect: Rect }
  | { kind: "arch"; rect: Rect }
  | { kind: "night"; rect: Rect }
  | { kind: "knot"; rect: Rect };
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
type At = (u: number, t: number, o: V) => void;
/** One thread's path. `n` threads braid around the same path, this one at slot `k`. */
type Strand = { at: At; r: number; k: number; n: number; len: number; w: number };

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
  }

  // measure each path, so braids twist at the same pitch whatever their size
  const o = { x: 0, y: 0, z: 0 };
  for (const s of out) {
    let len = 0;
    let px = 0;
    let py = 0;
    for (let i = 0; i <= 64; i++) {
      s.at(i / 64, 0, o);
      if (i) len += Math.hypot(o.x - px, o.y - py);
      px = o.x;
      py = o.y;
    }
    s.len = len;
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
          s.at(j / (P - 1), t, o);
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
      const settled = now - born > 3200 && alpha === alphaTo;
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
          s.at(u, still ? 0 : t, o);
          o.y -= shift;
          if (s.r > 0) {
            // offset from the cord's centre line, around it in 3D
            s.at(Math.max(0, u - 0.004), still ? 0 : t, a);
            s.at(Math.min(1, u + 0.004), still ? 0 : t, b);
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
          if (!still && born > 0) {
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

      // draw, thread by thread, in short runs so the width follows the depth
      const RUN = 8;
      const glow = dark ? "rgba(240,212,150,0.10)" : "rgba(68,53,47,0.11)";
      const body = dark ? [214, 186, 128] : [170, 132, 72];
      const shine = dark ? "rgba(255,243,212,0.75)" : "rgba(252,236,196,0.8)";
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      for (let pass = 0; pass < 3; pass++) {
        for (let i = 0; i < T; i++) {
          const pi = pos[i];
          const sw = current[i].w;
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
            if (pass === 0) {
              ctx.strokeStyle = glow;
              ctx.lineWidth = (dark ? 4.5 : 1.8) * sc * sw;
              ctx.globalAlpha = alpha * depth;
            } else if (pass === 1) {
              const lit = 0.82 + 0.18 * Math.sin(u * 40 + i);
              ctx.strokeStyle = `rgb(${(body[0] * lit) | 0},${(body[1] * lit) | 0},${(body[2] * lit) | 0})`;
              ctx.lineWidth = 1.25 * sc * sw;
              ctx.globalAlpha = alpha * Math.min(1, depth);
            } else {
              const d = Math.abs(u - g);
              const hot = d < 0.06 ? 1 - d / 0.06 : 0;
              ctx.strokeStyle = shine;
              ctx.lineWidth = 0.55 * sc * sw * (1 + hot * 0.8);
              ctx.globalAlpha = alpha * Math.min(1, depth) * (0.35 + hot * 0.65);
            }
            ctx.stroke();
          }
        }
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
