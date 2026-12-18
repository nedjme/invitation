"use client";

import {
  animate,
  motion,
  type MotionValue,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "framer-motion";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { detailFor, emblemSvg } from "@/lib/brand/emblem";
import { buzz } from "@/lib/fx/haptics";
import { onTilt, requestTilt } from "@/lib/fx/tilt";
import type { Dict } from "@/lib/i18n";
import type { InvitationView } from "@/lib/invitation-view";
import { formatDate, formatDotted, formatTime } from "@/lib/time";
import type { Lang } from "@/lib/types";
import { useSound } from "../audio/sound";
import { AnimatedEmblem } from "../brand/animated-emblem";
import { Emblem } from "../brand/emblem";
import { Particles } from "../fx/particles";
import { Zellige } from "../ornaments";
import { threads } from "../threads/field";

/*
 * The opening: six gold threads spiral up out of the dark like comets, twist
 * into one cord, and its tip runs round the outline of an envelope, laying its
 * edge in one stroke; the envelope, in deep forest-green paper, then appears
 * inside it and its embroidery is sewn. The envelope is tied with a gold thread: one pull
 * on it (or a tap anywhere) and the thread slides off; from there everything
 * happens by itself. It turns over, the flap swings open, the letter is drawn
 * out, the envelope falls away and the letter unfolds in front of you, while
 * the threads orbit it. "Discover your invitation" then steps into it.
 * Built
 * from layered planes and CSS 3D transforms (no WebGL). The light follows the
 * pointer on desktop and the phone's own tilt on mobile, so the foil, the
 * brass frame, the emblem and the thread catch it as the envelope moves.
 */

const SILK = [0.22, 1, 0.36, 1] as const;
const HINGE = [0.65, 0, 0.35, 1] as const;
const RATIO = 1.42; // envelope width : height
const PULL = 0.2; // share of the envelope's width the thread must be pulled
const FLAP_DEPTH = 0.56; // flap height, as a share of the envelope's height
const FLAP = "M0 0 H300 V4 C 262 48, 182 82, 150 112 C 118 82, 38 48, 0 4 Z";
const flapMask = (d: string) => {
  const url = `url("data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 300 112' preserveAspectRatio='none'><path d='${d}'/></svg>`,
  )}")`;
  return { maskImage: url, WebkitMaskImage: url, maskSize: "100% 100%", WebkitMaskSize: "100% 100%" } as const;
};
const FLAP_MASK = flapMask(FLAP);

type Phase = "arrive" | "front" | "untying" | "flipping" | "back" | "opening" | "letter" | "entering";

function splitName(full: string, first: string): [string, string] {
  return [first, full.trim().slice(first.length).trim()];
}

function useViewport() {
  const [v, set] = useState({ vw: 390, vh: 844 });
  useLayoutEffect(() => {
    const m = () => set({ vw: window.innerWidth, vh: window.innerHeight });
    m();
    window.addEventListener("resize", m);
    return () => window.removeEventListener("resize", m);
  }, []);
  return v;
}

export function EnvelopeIntro({
  view,
  t,
  lang,
  recipient,
  onBegin,
  onReveal,
  onDone,
}: {
  view: InvitationView;
  t: Dict;
  lang: Lang;
  recipient: string;
  /** First real interaction (counts the invitation as opened). */
  onBegin: () => void;
  /** The invitation underneath should mount now (opened: the guest saw the letter). */
  onReveal: (opened: boolean) => void;
  onDone: () => void;
}) {
  const reduce = !!useReducedMotion();
  const soundApi = useSound();
  const soundRef = useRef(soundApi);
  soundRef.current = soundApi;

  // ── geometry ──────────────────────────────────────────────────────────
  const { vw, vh } = useViewport();
  const W = Math.round(Math.min(vw * 0.86, 520, vh * 0.44 * RATIO));
  const H = W / RATIO;
  const LW = W * 0.9; // letter, folded
  const LH = H * 0.86;
  const LT = H * 0.07;
  const LL = (W - LW) / 2;
  // unfolded, the letter is twice as tall; fit it on screen with room for the button
  const fit = Math.min((vw * 0.92) / LW, (vh * (vw < 640 ? 0.62 : 0.72)) / (2 * LH), 1.6);

  // ── state ─────────────────────────────────────────────────────────────
  const [phase, setPhaseState] = useState<Phase>(reduce ? "letter" : "arrive");
  const phaseRef = useRef<Phase>(phase);
  const setPhase = (p: Phase) => {
    phaseRef.current = p;
    setPhaseState(p);
  };
  const [side, setSide] = useState<"front" | "back">(reduce ? "back" : "front");
  const [tied, setTied] = useState(!reduce);
  const [letterOut, setLetterOut] = useState(reduce);
  const [emblemOn, setEmblemOn] = useState(reduce);
  const interacted = useRef(false);
  const timers = useRef<number[]>([]);
  const later = (s: number, fn: () => void) => timers.current.push(window.setTimeout(fn, s * 1000));
  const wait = (s: number) => new Promise<void>((r) => later(s, r));
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  // ── motion values ─────────────────────────────────────────────────────
  const flipY = useMotionValue(0);
  const flapX = useMotionValue(reduce ? 180 : 0);
  const letterY = useMotionValue(0);
  const letterS = useMotionValue(1);
  const coverX = useMotionValue(reduce ? 180 : 0);
  const shellY = useMotionValue(0);
  const shellO = useMotionValue(reduce ? 0 : 1);
  const sceneO = useMotionValue(1);

  // tilt toward the pointer (desktop) or a slow drift (touch)
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  // no tilt while the threads hold the envelope's edge: they are drawn flat
  const tiltAmt = useMotionValue(0);
  // the cord around the envelope, once the threads hand it over
  const cordO = useMotionValue(0);
  const rx = useSpring(
    useTransform(() => -py.get() * 10 * tiltAmt.get()),
    { stiffness: 50, damping: 14 },
  );
  const ry = useSpring(
    useTransform(() => px.get() * 13 * tiltAmt.get()),
    { stiffness: 50, damping: 14 },
  );
  const lx = useTransform(ry, [-13, 13], [12, 88]);
  const ly = useTransform(rx, [-10, 10], [88, 12]);
  const sheen = useMotionTemplate`radial-gradient(90% 75% at ${lx}% ${ly}%, rgba(255,238,200,.26), rgba(255,238,200,0) 62%)`;
  const glint = useMotionTemplate`linear-gradient(${useTransform(ry, [-13, 13], [95, 140])}deg, transparent 30%, rgba(255,246,220,.55) 48%, transparent 66%)`;

  // the gold thread: how far its tail has been pulled, and how much has slid off
  const tailX = useMotionValue(0);
  const tailY = useMotionValue(0);
  const sway = useMotionValue(0);
  const unravel = useMotionValue(0);
  const knotS = useMotionValue(1);

  const flapT = useMotionTemplate`perspective(1400px) rotateX(${flapX}deg)`;
  const flapOut = useTransform(flapX, (v) => (v < 90 ? 1 : 0));
  const flapIn = useTransform(flapX, (v) => (v < 90 ? 0 : 1));
  const flapZ = useTransform(flapX, (v) => (v < 90 ? 5 : 1));
  const flapShade = useTransform(flapX, [0, 90, 180], [0, 0.45, 0.1]);
  const coverT = useMotionTemplate`perspective(1600px) rotateX(${coverX}deg)`;
  const coverOut = useTransform(coverX, (v) => (v < 90 ? 1 : 0));
  const coverIn = useTransform(coverX, (v) => (v < 90 ? 0 : 1));
  const coverShade = useTransform(coverX, [0, 90, 180], [0, 0.3, 0]);
  const creaseO = useTransform(coverX, [120, 180], [0, 1]);

  useEffect(() => {
    if (reduce) return;
    const fine = window.matchMedia("(pointer: fine)").matches;
    if (fine) {
      const move = (e: PointerEvent) => {
        px.set((e.clientX / window.innerWidth) * 2 - 1);
        py.set((e.clientY / window.innerHeight) * 2 - 1);
      };
      window.addEventListener("pointermove", move);
      return () => window.removeEventListener("pointermove", move);
    }
    // a slow drift until the phone's own tilt takes over
    const a = animate(px, [-0.35, 0.35], { duration: 7, repeat: Infinity, repeatType: "mirror", ease: "easeInOut" });
    const b = animate(py, [0.25, -0.25], { duration: 9, repeat: Infinity, repeatType: "mirror", ease: "easeInOut" });
    const off = onTilt(({ x, y }) => {
      a.stop();
      b.stop();
      px.set(x);
      py.set(y);
    });
    return () => {
      a.stop();
      b.stop();
      off();
    };
  }, [reduce, px, py]);

  // keep the letter centred and fitted if the screen changes size
  useEffect(() => {
    if (phaseRef.current !== "letter") return;
    letterY.set(H / 2 - LT);
    letterS.set(fit);
  }, [H, LT, fit, letterY, letterS, phase]);

  // ── the sequence ──────────────────────────────────────────────────────
  const interact = useCallback(() => {
    soundRef.current.unlock();
    requestTilt();
    if (!interacted.current) {
      interacted.current = true;
      onBegin();
      soundRef.current.startMusic();
    }
  }, [onBegin]);

  const flip = useCallback(
    async (byGuest: boolean) => {
      const p = phaseRef.current;
      if (p !== "front" && p !== "arrive" && p !== "untying") return;
      if (byGuest) interact();
      setPhase("flipping");
      soundRef.current.play("flip");
      await animate(flipY, 90, { duration: 0.42, ease: [0.55, 0, 0.85, 0.35] });
      setSide("back");
      flipY.set(-90);
      await animate(flipY, 0, { duration: 0.75, ease: SILK });
      setPhase("back");
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [interact, flipY],
  );

  // the threads: in from the dark, a whirl, then the envelope's edge
  const geo = useRef({ W, H, vw, vh, fit, LW, LH });
  const arrivedAt = useRef(0);
  geo.current = { W, H, vw, vh, fit, LW, LH };
  const edge = () => {
    const g = geo.current;
    return { x: g.vw / 2 - g.W / 2, y: g.vh / 2 - g.H / 2, w: g.W, h: g.H };
  };
  const orbit = () => {
    const g = geo.current;
    const w = g.LW * g.fit;
    const h = 2 * g.LH * g.fit;
    return { x: g.vw / 2 - w / 2, y: g.vh / 2 - h / 2, w, h };
  };
  useEffect(() => {
    threads.tone("dark");
    if (reduce) {
      threads.form({ kind: "halo", rect: orbit() });
      threads.fade(1);
      return;
    }
    // comets out of the dark, twisting into a cord that lays the envelope's edge
    arrivedAt.current = performance.now();
    threads.form({ kind: "arrival", rect: edge(), rot: -2.5 });
    threads.fade(1, 0.4);
    later(4.5, () => {
      if (phaseRef.current !== "arrive") return;
      // the threads become the envelope's own cord, which can move with it
      void animate(cordO, 1, { duration: 0.7 });
      threads.fade(0, 0.9);
      void animate(tiltAmt, 1, { duration: 1.6, delay: 0.5 });
      setPhase("front");
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduce]);

  // the envelope's edge moves with the screen (the first measure of the
  // screen lands just after the arrival began: it simply starts again, sized)
  useEffect(() => {
    if (phaseRef.current === "arrive" && !reduce) {
      if (performance.now() - arrivedAt.current < 600) threads.form({ kind: "arrival", rect: edge(), rot: -2.5 });
      else threads.form({ kind: "envelope", rect: edge(), rot: -2.5 });
    }
    else if (phaseRef.current === "letter") threads.form({ kind: "halo", rect: orbit() });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [W, H, vw, vh]);

  useEffect(() => {
    if (reduce) return;
    // the loose end of the thread stirs, asking to be pulled
    const a = animate(sway, [0, 5, -3, 0], { duration: 3.2, repeat: Infinity, repeatDelay: 1.2, ease: "easeInOut", delay: 2.4 });
    return () => a.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduce]);

  const open = useCallback(async () => {
    if (phaseRef.current !== "back") return;
    setPhase("opening");
    const s = soundRef.current;
    await wait(0.25);
    s.play("paper");
    void animate(flapX, 180, { duration: 1.2, ease: HINGE });
    await wait(1.05);
    // the letter is drawn out; the emblem on its cover writes itself in gold
    setEmblemOn(true);
    s.play("lines");
    await animate(letterY, -(LT + LH) - 4, { duration: 1.6, ease: [0.45, 0, 0.2, 1] });
    setLetterOut(true);
    // the envelope falls away and the letter comes to you
    void animate(shellY, H * 1.2 + vh * 0.45, { duration: 1.5, ease: [0.55, 0, 0.8, 0.4] });
    void animate(shellO, 0, { duration: 1.1, delay: 0.35 });
    void animate(tiltAmt, 0.3, { duration: 1.4 });
    const s1 = fit * 0.9;
    void animate(letterS, s1, { duration: 1.6, ease: SILK });
    await animate(letterY, H / 2 - LT - (s1 * LH) / 2, { duration: 1.6, ease: SILK });
    await wait(0.5);
    // and unfolds
    s.play("unfold");
    void animate(letterS, fit, { duration: 1.5, ease: HINGE });
    void animate(letterY, H / 2 - LT, { duration: 1.5, ease: HINGE });
    await animate(coverX, 180, { duration: 1.5, ease: HINGE });
    setPhase("letter");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [H, LH, LT, fit, vh]);

  // ── pull the thread: it slides off, and the rest unfolds by itself ────
  const untie = useCallback(async () => {
    const p = phaseRef.current;
    if (p !== "front" && p !== "arrive") return;
    interact();
    const early = p === "arrive";
    setPhase("untying");
    sway.stop();
    sway.set(0);
    // the cord lifts off the envelope as threads again, and they take flight
    void animate(tiltAmt, 0, { duration: 0.3 });
    void animate(cordO, 0, { duration: 0.45 });
    threads.fade(1, early ? 0.3 : 0.45);
    later(early ? 0.1 : 0.4, () => threads.form({ kind: "halo", rect: orbit() }));
    soundRef.current.play("untie");
    buzz(10);
    void animate(knotS, 0, { duration: 0.35, ease: "easeIn" });
    void animate(tailX, tailX.get() + W * 0.55, { duration: 0.9, ease: [0.5, 0, 0.9, 0.5] });
    void animate(tailY, tailY.get() + vh * 0.55, { duration: 0.9, ease: [0.5, 0, 0.9, 0.5] });
    await animate(unravel, 1, { duration: 0.85, ease: [0.55, 0, 0.75, 0.6] });
    setTied(false);
    await flip(false);
    await open();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [interact, flip, open, W, vh]);

  const pullEnd = () => {
    if (phaseRef.current !== "front" && phaseRef.current !== "arrive") return;
    if (Math.hypot(tailX.get(), tailY.get()) > W * PULL) void untie();
    else {
      void animate(tailX, 0, { type: "spring", stiffness: 300, damping: 18 });
      void animate(tailY, 0, { type: "spring", stiffness: 300, damping: 18 });
    }
  };

  const enter = useCallback(async () => {
    if (phaseRef.current !== "letter") return;
    interact();
    soundRef.current.play("reveal");
    setPhase("entering");
    onReveal(true);
    if (reduce) {
      await animate(sceneO, 0, { duration: 0.5 });
      onDone();
      return;
    }
    void animate(tiltAmt, 0, { duration: 0.6 });
    void animate(letterS, fit * 3.4, { duration: 1.5, ease: [0.6, 0, 0.25, 1] });
    await animate(sceneO, 0, { duration: 0.9, delay: 0.6, ease: "easeInOut" });
    onDone();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [interact, onReveal, onDone, reduce, fit]);

  const skip = useCallback(async () => {
    interact();
    setPhase("entering");
    onReveal(false);
    await animate(sceneO, 0, { duration: 0.7 });
    onDone();
  }, [interact, onReveal, onDone, sceneO]);

  // ── content ───────────────────────────────────────────────────────────
  const [first1, last1] = splitName(view.partnerOne, view.partnerOneFirst);
  const [first2, last2] = splitName(view.partnerTwo, view.partnerTwoFirst);
  const longDate = formatDate(view.date, lang, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const dateLine = `${longDate.charAt(0).toUpperCase()}${longDate.slice(1)} · ${formatTime(view.time, lang)}`;
  const fs = LW / 24; // the letter's type is set in em of this

  const floating = phase === "front" || phase === "back";
  const hint = phase === "front" ? t.pullThread : null;

  return (
    <motion.div
      className="fixed inset-0 z-40 overflow-hidden text-[#f2e8cf] select-none"
      style={{
        opacity: sceneO,
        background: "radial-gradient(110% 85% at 50% 44%, #3d5344 0%, #2c3d32 42%, #18221b 100%)",
        // where the light falls, for the foil, the brass frame and the wax
        ["--lx" as string]: lx,
        ["--ly" as string]: ly,
      }}
    >
      <div className="plaster-dark pointer-events-none absolute inset-0" aria-hidden />
      <Particles density={0.7} still={reduce} />
      {/* a pool of warm light where the envelope rests */}
      <div
        aria-hidden
        className="light-drift pointer-events-none absolute top-1/2 left-1/2 h-[120vmin] w-[120vmin] -translate-x-1/2 -translate-y-1/2"
        style={{ background: "radial-gradient(circle, rgba(242,217,160,.16), rgba(242,217,160,.05) 38%, transparent 62%)" }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{ background: "radial-gradient(75% 60% at 50% 46%, transparent 45%, rgba(8,13,10,.6) 100%)" }}
      />

      <div className="absolute inset-0 flex items-center justify-center" style={{ perspective: 1600 }}>
        {/* arrival: the paper appears inside the edge the threads have drawn */}
        <motion.div
          initial={reduce ? false : { opacity: 0, rotateZ: -2.5, scale: 0.985, filter: "blur(4px)" }}
          animate={
            phase === "letter" || phase === "entering" || letterOut
              ? { opacity: 1, rotateZ: 0, scale: 1, filter: "blur(0px)" }
              : { opacity: 1, rotateZ: -2.5, scale: 1, filter: "blur(0px)" }
          }
          transition={letterOut ? { duration: 1.4, ease: SILK } : { duration: 1.2, delay: 3.25, ease: "easeOut" }}
          style={{ transformPerspective: 1600 }}
        >
          <motion.div
            animate={floating && !reduce ? { y: [0, -7, 0] } : { y: 0 }}
            transition={floating ? { duration: 6, repeat: Infinity, ease: "easeInOut" } : { duration: 1 }}
          >
            {/* contact shadow on the "table" of darkness */}
            <motion.div
              aria-hidden
              className="pointer-events-none absolute left-[6%] right-[6%] rounded-[50%] bg-black/45 blur-2xl"
              style={{ top: H * 0.92, height: H * 0.22, opacity: shellO }}
            />
            <motion.div style={{ rotateX: rx, rotateY: ry, transformPerspective: 1400 }}>
              <motion.div style={{ rotateY: flipY, transformPerspective: 1400, width: W, height: H }} className="relative">
                {side === "front" ? (
                  <button
                    type="button"
                    onClick={() => void untie()}
                    aria-label={t.pullThread}
                    className="paper-forest absolute inset-0 cursor-pointer overflow-hidden rounded-[3px] outline-none"
                    style={{
                      boxShadow:
                        "0 40px 70px -30px rgba(0,0,0,.65), 0 14px 28px -14px rgba(0,0,0,.5), inset 0 1px 0 rgba(255,240,210,.1), inset 0 -1px 0 rgba(0,0,0,.35)",
                    }}
                  >
                    <span aria-hidden className="foil-frame absolute inset-[5.5%]" />
                    {/* gold embroidery, sewn onto the paper once it has arrived */}
                    <Embroidery W={W} H={H} delay={3.9} still={!!reduce} />
                    <span className="absolute left-1/2 -translate-x-1/2" style={{ top: H * 0.14 }}>
                      <span className="relative block">
                        <Emblem size={Math.round(W * 0.13)} />
                        <FoilGlint size={Math.round(W * 0.13)} />
                      </span>
                    </span>
                    <span className="absolute inset-x-0 flex flex-col items-center" style={{ top: H * 0.5 }}>
                      <span className="eyebrow-light opacity-80" style={{ fontSize: Math.max(8, W * 0.021) }}>
                        {t.envelopeFor}
                      </span>
                      <span
                        className="foil mt-[0.3em] px-[6%] font-serif leading-[1.1] italic"
                        style={{ fontSize: W * (recipient.length > 18 ? 0.064 : 0.078) }}
                      >
                        {recipient}
                      </span>
                      <span className="eyebrow-light mt-[1.4em] opacity-60" style={{ fontSize: Math.max(8, W * 0.019) }}>
                        {formatDotted(view.date)}
                      </span>
                    </span>
                    <motion.span aria-hidden className="absolute inset-0 mix-blend-soft-light" style={{ background: sheen }} />
                  </button>
                ) : null}
                {side === "front" && !reduce ? (
                  <Cord W={W} H={H} opacity={cordO} />
                ) : null}
                {side === "front" ? null : (
                  <div className="absolute inset-0">
                    {/* inside of the envelope */}
                    <motion.div
                      className="paper-forest absolute inset-0 rounded-[3px]"
                      style={{
                        y: shellY,
                        opacity: shellO,
                        boxShadow: "0 40px 70px -30px rgba(0,0,0,.65), 0 14px 28px -14px rgba(0,0,0,.5)",
                      }}
                    >
                      <div className="absolute inset-0 rounded-[3px] bg-gradient-to-b from-black/55 via-black/25 to-black/10" />
                    </motion.div>

                    {/* the letter */}
                    <motion.div
                      className="absolute"
                      style={{
                        left: LL,
                        top: LT,
                        width: LW,
                        height: LH,
                        y: letterY,
                        scale: letterS,
                        originX: 0.5,
                        originY: 0,
                        zIndex: letterOut ? 8 : 2,
                        fontSize: fs,
                      }}
                    >
                      {/* inner page: the lower half once unfolded */}
                      <div
                        className="paper-cotton absolute inset-0 overflow-hidden rounded-[2px] text-ink"
                        style={{ boxShadow: "0 30px 50px -30px rgba(0,0,0,.6), 0 2px 6px rgba(0,0,0,.18)" }}
                      >
                        <LetterFrame W={LW} H={LH} half="bottom" go={phase === "letter"} still={!!reduce} />
                        <div className="flex h-full flex-col items-center pt-[0.4em] text-center">
                          <span className="font-serif text-[2em] leading-none font-light text-terracotta italic">&amp;</span>
                          <span className="mt-[0.15em] font-serif text-[2.7em] leading-[1.02] font-light">{first2}</span>
                          {last2 && (
                            <span className="mt-[0.5em] font-sans text-[0.62em] font-medium tracking-[0.42em] text-gold-deep uppercase">
                              {last2}
                            </span>
                          )}
                          <span className="mt-[1.4em] font-sans text-[0.6em] font-medium tracking-[0.36em] text-accent uppercase">
                            {t.areMarrying}
                          </span>
                          <span className="mt-[0.7em] font-serif text-[1.06em] italic text-ink-soft">{dateLine}</span>
                          <span className="mt-[0.2em] font-serif text-[1.06em] italic text-ink-soft">{view.venue.name}</span>
                        </div>
                      </div>
                      <motion.div
                        aria-hidden
                        className="pointer-events-none absolute inset-x-0 -top-[0.6em] h-[1.2em]"
                        style={{
                          opacity: creaseO,
                          background: "linear-gradient(to bottom, transparent, rgba(68,53,47,.12) 50%, transparent)",
                        }}
                      />

                      {/* the cover, hinged on its top edge */}
                      <motion.div className="absolute inset-0" style={{ transform: coverT, transformOrigin: "50% 0%" }}>
                        {/* outside: the emblem */}
                        <motion.div
                          className="paper-cotton absolute inset-0 flex flex-col items-center justify-center overflow-hidden rounded-[2px]"
                          style={{ opacity: coverOut, boxShadow: "0 1px 4px rgba(0,0,0,.25)" }}
                        >
                          <CoverStitch W={LW} H={LH} />
                          <div style={{ width: LH * 0.5, height: LH * 0.5 }}>
                            <AnimatedEmblem play={emblemOn} size="100%" detail="medium" speed={0.8} />
                          </div>
                          <span className="mt-[0.7em] font-sans text-[0.56em] font-medium tracking-[0.38em] text-gold-deep uppercase">
                            {view.partnerOneFirst} &amp; {view.partnerTwoFirst}
                          </span>
                          <motion.span className="absolute inset-0 mix-blend-overlay" style={{ background: glint, opacity: 0.6 }} />
                        </motion.div>
                        {/* inside: the upper half once unfolded */}
                        <motion.div
                          className="paper-cotton absolute inset-0 overflow-hidden rounded-[2px] text-ink"
                          style={{ opacity: coverIn, scaleY: -1, boxShadow: "0 -20px 40px -30px rgba(0,0,0,.5)" }}
                        >
                          <LetterFrame W={LW} H={LH} half="top" go={phase === "letter"} still={!!reduce} />
                          <span className="absolute top-[6%] left-1/2 -translate-x-1/2 -translate-y-1/2 bg-paper px-[0.4em] text-gold">
                            <svg width="1em" height="1em" viewBox="0 0 24 24" aria-hidden>
                              <g fill="none" stroke="currentColor" strokeWidth="1.2">
                                <rect x="4" y="4" width="16" height="16" />
                                <rect x="4" y="4" width="16" height="16" transform="rotate(45 12 12)" />
                              </g>
                            </svg>
                          </span>
                          <div className="flex h-full flex-col items-center justify-end pb-[0.5em] text-center">
                            <Emblem size={Math.round(LW * 0.15)} variant="embossed" className="mb-auto mt-[12%] opacity-90" />
                            <span className="font-sans text-[0.58em] font-medium tracking-[0.36em] text-gold-deep uppercase">
                              {t.envelopeFor} {recipient}
                            </span>
                            <span className="mt-[1em] font-serif text-[1.1em] text-ink-soft italic">{t.withLove}</span>
                            <span className="mt-[0.5em] font-serif text-[2.7em] leading-[1.02] font-light">{first1}</span>
                            {last1 && (
                              <span className="mt-[0.5em] font-sans text-[0.62em] font-medium tracking-[0.42em] text-gold-deep uppercase">
                                {last1}
                              </span>
                            )}
                          </div>
                        </motion.div>
                        <motion.div aria-hidden className="pointer-events-none absolute inset-0 bg-[#2a1d10]" style={{ opacity: coverShade }} />
                      </motion.div>
                    </motion.div>

                    {/* the pocket: left, right and bottom folds */}
                    <motion.div className="absolute inset-0 z-[3]" style={{ y: shellY, opacity: shellO }}>
                      <Fold clip="polygon(0 0, 53% 55%, 0 100%)" shade="linear-gradient(100deg, rgba(255,240,210,.06), rgba(0,0,0,.08))" shadow="drop-shadow(1.5px 0 2px rgba(0,0,0,.45))">
                        <FoldStitch W={W} H={H} tri={[[0, 0], [W * 0.53, H * 0.55], [0, H]]} />
                      </Fold>
                      <Fold clip="polygon(100% 0, 47% 55%, 100% 100%)" shade="linear-gradient(260deg, rgba(0,0,0,.02), rgba(0,0,0,.14))" shadow="drop-shadow(-1.5px 0 2px rgba(0,0,0,.45))">
                        <FoldStitch W={W} H={H} tri={[[W, 0], [W * 0.47, H * 0.55], [W, H]]} />
                      </Fold>
                      <Fold clip="polygon(0 100%, 50% 42%, 100% 100%)" shade="linear-gradient(0deg, rgba(255,240,210,.07), rgba(0,0,0,.04))" shadow="drop-shadow(0 -2px 3px rgba(0,0,0,.45))">
                        <FoldStitch W={W} H={H} tri={[[0, H], [W * 0.5, H * 0.42], [W, H]]} rose />
                      </Fold>
                      <motion.div aria-hidden className="pointer-events-none absolute inset-0 mix-blend-soft-light" style={{ background: sheen }} />
                    </motion.div>

                    {/* the flap */}
                    <motion.div
                      className="absolute inset-x-0 top-0"
                      style={{ height: H * FLAP_DEPTH, transform: flapT, transformOrigin: "50% 0%", zIndex: flapZ, y: shellY, opacity: shellO }}
                    >
                      <motion.div className="absolute inset-0" style={{ opacity: flapOut, filter: "drop-shadow(0 5px 5px rgba(0,0,0,.45))" }}>
                        <div className="paper-forest absolute inset-0" style={FLAP_MASK} />
                        <FlapStitch W={W} FH={H * FLAP_DEPTH} />
                        <svg viewBox="0 0 300 112" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden>
                          <path
                            d="M0 4 C 38 48, 118 82, 150 112 C 182 82, 262 48, 300 4"
                            fill="none"
                            stroke="#c5a66d"
                            strokeOpacity={0.5}
                            strokeWidth={0.8}
                            vectorEffect="non-scaling-stroke"
                          />
                        </svg>
                        <motion.div className="absolute inset-0 mix-blend-soft-light" style={{ ...FLAP_MASK, background: sheen }} />
                      </motion.div>
                      <motion.div className="absolute inset-0" style={{ opacity: flapIn, scaleY: -1 }}>
                        <div className="paper-forest absolute inset-0" style={FLAP_MASK} />
                        <div className="absolute inset-x-[3%] top-[5%] bottom-[8%] overflow-hidden bg-[#eae2d4]" style={FLAP_MASK}>
                          <Zellige color="#b8955a" opacity={0.5} size={26} />
                        </div>
                      </motion.div>
                      <motion.div aria-hidden className="pointer-events-none absolute inset-0 bg-black" style={{ ...FLAP_MASK, opacity: flapShade }} />
                    </motion.div>

                    {/* the brass button the thread was wound around, at the flap's point */}
                    <motion.div
                      aria-hidden
                      className="absolute z-[6] -translate-x-1/2 -translate-y-1/2 rounded-full"
                      style={{
                        left: W / 2,
                        top: H * FLAP_DEPTH - W * 0.012,
                        width: W * 0.05,
                        height: W * 0.05,
                        y: shellY,
                        opacity: shellO,
                        background: "radial-gradient(circle at 35% 30%, #f3e1b0, #c5a66d 45%, #7d6033 100%)",
                        boxShadow: "0 2px 3px rgba(0,0,0,.45), inset 0 -1px 1px rgba(0,0,0,.3)",
                      }}
                    />
                  </div>
                )}
                {tied && (
                  <Thread
                    W={W}
                    H={H}
                    tailX={tailX}
                    tailY={tailY}
                    sway={sway}
                    unravel={unravel}
                    knotS={knotS}
                    label={t.pullThread}
                    onPullStart={() => {
                      sway.stop();
                      sway.set(0);
                      interact();
                    }}
                    onPull={() => Math.hypot(tailX.get(), tailY.get()) > W * PULL * 1.6 && void untie()}
                    onPullEnd={pullEnd}
                    onTap={() => void untie()}
                  />
                )}
              </motion.div>
            </motion.div>
          </motion.div>
        </motion.div>
      </div>

      {/* prompts */}
      <div className="pointer-events-none absolute inset-x-0 bottom-[max(9%,calc(env(safe-area-inset-bottom)+3.5rem))] flex justify-center">
        <motion.p
          key={hint ?? "none"}
          className="font-serif text-[1.25rem] font-light text-[#f2e8cf]/85 italic"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: hint ? 1 : 0, y: 0 }}
          transition={{ duration: 1, delay: 0.4 }}
        >
          {hint}
        </motion.p>
      </div>
      <div className="absolute inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+5.25rem)] flex justify-center px-6 sm:bottom-[max(4%,calc(env(safe-area-inset-bottom)+1rem))]">
        <motion.button
          type="button"
          onClick={() => void enter()}
          disabled={phase !== "letter"}
          className="group relative overflow-hidden rounded-full border border-[#c5a66d]/60 bg-[#1f2b23]/40 px-8 py-4 font-sans text-[0.66rem] font-medium tracking-[0.32em] text-[#f6ecd2] uppercase backdrop-blur-sm transition-colors duration-700 hover:border-[#ddcb9f] hover:bg-[#c5a66d]/15"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: phase === "letter" ? 1 : 0, y: phase === "letter" ? 0 : 10 }}
          transition={{ duration: 1.1, delay: phase === "letter" ? 0.4 : 0, ease: SILK }}
          style={{ pointerEvents: phase === "letter" ? "auto" : "none" }}
        >
          <span className="relative z-10">{t.discover}</span>
          {!reduce && (
            <motion.span
              aria-hidden
              className="absolute inset-y-0 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-[#f6e2b0]/25 to-transparent"
              animate={phase === "letter" ? { x: ["-120%", "380%"] } : { x: "-120%" }}
              transition={{ duration: 2.4, repeat: Infinity, repeatDelay: 2.4, ease: "easeInOut" }}
            />
          )}
        </motion.button>
      </div>

      {phase !== "entering" && phase !== "letter" && (
        <motion.button
          type="button"
          onClick={() => void skip()}
          className="absolute top-[max(1.1rem,env(safe-area-inset-top))] left-5 z-20 font-sans text-[0.6rem] font-medium tracking-[0.28em] text-[#f2e8cf]/50 uppercase transition-colors hover:text-[#f2e8cf]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 2.5, duration: 1 }}
        >
          {t.skipIntro}
        </motion.button>
      )}
    </motion.div>
  );
}

function Fold({ clip, shade, shadow, children }: { clip: string; shade: string; shadow: string; children?: React.ReactNode }) {
  return (
    <div className="absolute inset-0" style={{ filter: shadow }}>
      <div className="paper-forest absolute inset-0 overflow-hidden rounded-[3px]" style={{ clipPath: clip }}>
        <div className="absolute inset-0" style={{ background: shade }} />
        {children}
      </div>
    </div>
  );
}

/* ── The seal: antique brass wax, the emblem pressed into it ───────────── */

/* ── The gold thread tied around the envelope ──────────────────────────── */

function Thread({
  W,
  H,
  tailX,
  tailY,
  sway,
  unravel,
  knotS,
  label,
  onPullStart,
  onPull,
  onPullEnd,
  onTap,
}: {
  W: number;
  H: number;
  tailX: MotionValue<number>;
  tailY: MotionValue<number>;
  sway: MotionValue<number>;
  unravel: MotionValue<number>;
  knotS: MotionValue<number>;
  label: string;
  onPullStart: () => void;
  onPull: () => void;
  onPullEnd: () => void;
  onTap: () => void;
}) {
  const x = W * 0.74; // where the thread runs around the envelope
  const yk = H * 0.64; // the knot
  const hx = x + W * 0.075; // the charm at the end of the loose tail, at rest
  const hy = H * 1.1;

  // pulling draws the knot (and the strands with it) toward the hand
  const kx = useTransform(() => x + tailX.get() * 0.16);
  const ky = useTransform(() => yk + tailY.get() * 0.1);
  const strand = (dx: number) =>
    // eslint-disable-next-line react-hooks/rules-of-hooks
    useTransform(() => {
      const k = kx.get() + dx;
      const j = ky.get();
      return `M${x + dx} -3 Q${(x + dx + k) / 2} ${j * 0.5} ${k} ${j} Q${(x + dx + k) / 2} ${(j + H) / 2} ${x + dx} ${H + 3}`;
    });
  const s1 = strand(-1.3);
  const s2 = strand(1.3);
  const tail = useTransform(() => {
    const k = kx.get();
    const j = ky.get();
    const ex = hx + tailX.get() + sway.get();
    const ey = hy + tailY.get();
    return `M${k} ${j} C${k + W * 0.02} ${j + H * 0.14}, ${ex - W * 0.04} ${ey - H * 0.16}, ${ex} ${ey}`;
  });
  const shortTail = useTransform(() => {
    const k = kx.get();
    const j = ky.get();
    return `M${k} ${j} C${k - W * 0.01} ${j + H * 0.08}, ${k - W * 0.05} ${j + H * 0.12}, ${k - W * 0.035} ${j + H * 0.2}`;
  });
  const len = useTransform(unravel, (u) => 1 - u);
  const tailFade = useTransform(unravel, [0, 0.7, 1], [1, 1, 0]);
  const knotT = useTransform(() => `translate(${kx.get()} ${ky.get()}) scale(${knotS.get()})`);
  const charmX = useTransform(() => tailX.get() + sway.get());

  const gold = "url(#thread-gold)";
  return (
    <div className="pointer-events-none absolute inset-0 z-[9]">
      <svg
        aria-hidden
        width={W}
        height={H}
        className="absolute inset-0 overflow-visible"
        style={{ filter: "drop-shadow(0 1.5px 1px rgba(10,16,12,.55))" }}
      >
        <defs>
          <linearGradient id="thread-gold" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#8a6a35" />
            <stop offset="0.3" stopColor="#e9d29b" />
            <stop offset="0.55" stopColor="#b8955a" />
            <stop offset="0.8" stopColor="#f3e1b0" />
            <stop offset="1" stopColor="#8a6a35" />
          </linearGradient>
        </defs>
        <g fill="none" strokeLinecap="round">
          {/* two strands wound around the envelope, sliding off as it is pulled */}
          <motion.path d={s1} stroke={gold} strokeWidth={1.25} style={{ pathLength: len, pathOffset: unravel }} />
          <motion.path d={s2} stroke={gold} strokeWidth={1.25} style={{ pathLength: len, pathOffset: unravel }} />
          {/* a twist of light along the silk */}
          <motion.path d={s1} stroke="#fff5d8" strokeOpacity={0.55} strokeWidth={0.5} strokeDasharray="2.5 4.5" style={{ opacity: len }} />
          {/* the loose ends */}
          <motion.path d={shortTail} stroke={gold} strokeWidth={1.25} style={{ opacity: knotS }} />
          <motion.path d={tail} stroke={gold} strokeWidth={1.35} style={{ opacity: tailFade }} />
          {/* the knot: two small loops */}
          <motion.g transform={knotT}>
            <path d={`M0 0 C${-W * 0.05} ${-H * 0.1}, ${-W * 0.085} ${-H * 0.005}, 0 0`} stroke={gold} strokeWidth={1.25} />
            <path d={`M0 0 C${W * 0.05} ${-H * 0.1}, ${W * 0.085} ${-H * 0.005}, 0 0`} stroke={gold} strokeWidth={1.25} />
            <circle r={2.4} fill="#c5a66d" />
          </motion.g>
        </g>
      </svg>
      {/* the charm on the loose end: drag it (or tap anywhere) to untie */}
      <motion.button
        type="button"
        aria-label={label}
        className="pointer-events-auto absolute flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 cursor-grab touch-none items-center justify-center rounded-full outline-none active:cursor-grabbing"
        style={{ left: hx, top: hy, x: charmX, y: tailY, opacity: tailFade }}
        drag
        dragMomentum={false}
        onPointerDown={onPullStart}
        onDrag={onPull}
        onDragEnd={onPullEnd}
        onTap={onTap}
      >
        <span
          className="relative block rounded-full"
          style={{
            width: Math.max(14, W * 0.034),
            height: Math.max(14, W * 0.034),
            background: "radial-gradient(circle at 35% 30%, #f7e7bb, #c5a66d 48%, #6d5228 100%)",
            boxShadow: "0 3px 5px rgba(0,0,0,.5), inset 0 -1px 1px rgba(0,0,0,.35)",
          }}
        >
          <svg viewBox="0 0 20 20" className="absolute inset-[18%]" aria-hidden>
            <g fill="none" stroke="#6d5228" strokeWidth={1.4} strokeOpacity={0.8}>
              <rect x="5" y="5" width="10" height="10" />
              <rect x="5" y="5" width="10" height="10" transform="rotate(45 10 10)" />
            </g>
          </svg>
        </span>
      </motion.button>
    </div>
  );
}

/* ── Embroidery on the envelope's face ─────────────────────────────────── */

const leaf = (x: number, y: number, a: number, L: number, w: number) => {
  const dx = Math.cos(a);
  const dy = Math.sin(a);
  const tx = x + dx * L;
  const ty = y + dy * L;
  const mx = x + (dx * L) / 2;
  const my = y + (dy * L) / 2;
  return `M${x} ${y} Q${mx - dy * w} ${my + dx * w} ${tx} ${ty} Q${mx + dy * w} ${my - dx * w} ${x} ${y}`;
};
const square = (x: number, y: number, r: number, turn: number) =>
  `M${[0, 1, 2, 3].map((i) => `${x + Math.cos(turn + (i * Math.PI) / 2) * r} ${y + Math.sin(turn + (i * Math.PI) / 2) * r}`).join(" L")} Z`;

type Run = { d: string; dash: string; w: number; delay: number; dur: number };
type Knot = { x: number; y: number; r: number; delay: number };

/**
 * Gold-thread embroidery on the front of the envelope, sewn by a needle of
 * light: a running seam inside the brass frame, the emblem's star in small at
 * each corner, a sun of stitches around the emblem and a vine either side of it.
 */
function Embroidery({ W, H, delay, still }: { W: number; H: number; delay: number; still: boolean }) {
  const runs: Run[] = [];
  const knots: Knot[] = [];
  const fx = 0.055 * W;
  const fy = 0.055 * H;
  const m = Math.max(7, W * 0.018);
  // the seam inside the frame, from the top middle all the way round
  const [x0, y0, x1, y1, r] = [fx + m, fy + m, W - fx - m, H - fy - m, 3];
  runs.push({
    d: `M${W / 2} ${y0} H${x1 - r} Q${x1} ${y0} ${x1} ${y0 + r} V${y1 - r} Q${x1} ${y1} ${x1 - r} ${y1} H${x0 + r} Q${x0} ${y1} ${x0} ${y1 - r} V${y0 + r} Q${x0} ${y0} ${x0 + r} ${y0} Z`,
    dash: "4.2 2.8",
    w: 1.3,
    delay: 0,
    dur: 2.6,
  });
  // rosettes on the frame's corners
  const R = Math.max(5, W * 0.02);
  [
    [fx, fy],
    [W - fx, fy],
    [W - fx, H - fy],
    [fx, H - fy],
  ].forEach(([x, y], i) => {
    runs.push({ d: square(x, y, R, Math.PI / 4), dash: "1.7 1.1", w: 1.05, delay: 0.5 + i * 0.3, dur: 0.5 });
    runs.push({ d: square(x, y, R, 0), dash: "1.7 1.1", w: 1.05, delay: 0.7 + i * 0.3, dur: 0.5 });
    knots.push({ x, y, r: 1.8, delay: 1.2 + i * 0.3 });
  });
  // a sun of stitches around the emblem
  const es = Math.round(W * 0.13);
  const cx = W / 2;
  const cy = H * 0.14 + es / 2;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2 - Math.PI / 2;
    const r0 = es * 0.64;
    const r1 = es * (i % 2 ? 0.74 : 0.84);
    runs.push({
      d: `M${cx + Math.cos(a) * r0} ${cy + Math.sin(a) * r0} L${cx + Math.cos(a) * r1} ${cy + Math.sin(a) * r1}`,
      dash: `${(r1 - r0) * 0.55} ${(r1 - r0) * 0.15}`,
      w: 1,
      delay: 1 + i * 0.045,
      dur: 0.22,
    });
  }
  // and a vine either side of it, with leaves in lazy-daisy stitch
  const L = W * 0.2;
  for (const sd of [-1, 1]) {
    const a0 = cx + sd * es * 0.95;
    const a1 = a0 + sd * L;
    const b = es * 0.12;
    runs.push({
      d: `M${a0} ${cy} C${a0 + sd * L * 0.33} ${cy - b}, ${a0 + sd * L * 0.66} ${cy + b}, ${a1} ${cy}`,
      dash: "3 2",
      w: 1.1,
      delay: 1.6,
      dur: 1.1,
    });
    [0.28, 0.52, 0.76].forEach((q, i) => {
      const x = a0 + sd * L * q;
      const y = cy + (i % 2 ? b * 0.45 : -b * 0.45);
      const up = i % 2 ? 1 : -1;
      const ang = sd > 0 ? (up < 0 ? -Math.PI * 0.3 : Math.PI * 0.3) : up < 0 ? -Math.PI * 0.7 : Math.PI * 0.7;
      runs.push({ d: leaf(x, y, ang, es * 0.26, es * 0.08), dash: "1.6 0.9", w: 0.95, delay: 1.9 + i * 0.22, dur: 0.4 });
    });
    knots.push({ x: a1 + sd * 3, y: cy, r: 2, delay: 2.7 });
  }
  return <Stitchwork W={W} H={H} runs={runs} knots={knots} delay={delay} still={still} />;
}

/* the colours of gold thread on green paper, and on cream */
const THREAD = {
  dark: { shade: "rgba(0,0,0,.5)", body: "#c5a66d", light: "#f6e7bd", lightO: 0.75 },
  light: { shade: "rgba(68,53,47,.32)", body: "#b08a4a", light: "#fbf0cf", lightO: 0.9 },
};
type Tone = keyof typeof THREAD;

const pathOf = (pts: [number, number][], closed = true) =>
  `M${pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(" L")}${closed ? " Z" : ""}`;

/** A triangle moved inward by d on every side. */
function insetTri(p: [number, number][], d: number): [number, number][] {
  const area = (p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) - (p[2][0] - p[0][0]) * (p[1][1] - p[0][1]);
  const sgn = area > 0 ? 1 : -1;
  const lines = p.map((a, i) => {
    const b = p[(i + 1) % 3];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const l = Math.hypot(dx, dy);
    const nx = (-dy / l) * sgn;
    const ny = (dx / l) * sgn;
    return { x: a[0] + nx * d, y: a[1] + ny * d, dx, dy };
  });
  return p.map((_, i) => {
    const l1 = lines[(i + 2) % 3];
    const l2 = lines[i];
    const den = l1.dx * l2.dy - l1.dy * l2.dx;
    const t = ((l2.x - l1.x) * l2.dy - (l2.y - l1.y) * l2.dx) / den;
    return [l1.x + l1.dx * t, l1.y + l1.dy * t] as [number, number];
  });
}

/** A closed, finely sampled convex outline moved inward by d. */
function insetOutline(p: [number, number][], d: number): [number, number][] {
  let area = 0;
  p.forEach((a, i) => {
    const b = p[(i + 1) % p.length];
    area += a[0] * b[1] - b[0] * a[1];
  });
  const sgn = area > 0 ? 1 : -1;
  return p.map((c, i) => {
    const a = p[(i - 1 + p.length) % p.length];
    const b = p[(i + 1) % p.length];
    const tx = b[0] - a[0];
    const ty = b[1] - a[1];
    const l = Math.hypot(tx, ty) || 1;
    return [c[0] + (-ty / l) * sgn * d, c[1] + (tx / l) * sgn * d] as [number, number];
  });
}

/** The emblem's star in small (two squares), with a knot at its heart. */
function rosette(x: number, y: number, R: number, delay: number, runs: Run[], knots: Knot[], w = 1.05) {
  runs.push({ d: square(x, y, R, Math.PI / 4), dash: "1.7 1.1", w, delay, dur: 0.5 });
  runs.push({ d: square(x, y, R, 0), dash: "1.7 1.1", w, delay: delay + 0.2, dur: 0.5 });
  knots.push({ x, y, r: Math.max(1.5, R * 0.3), delay: delay + 0.6 });
}

/**
 * Stitches and knots over a W×H piece of paper. `go` starts the needle (it
 * waits until then); `still` shows the work already done.
 */
function Stitchwork({
  W,
  H,
  runs,
  knots,
  delay = 0,
  still,
  go = true,
  tone = "dark",
}: {
  W: number;
  H: number;
  runs: Run[];
  knots: Knot[];
  delay?: number;
  still: boolean;
  go?: boolean;
  tone?: Tone;
}) {
  const c = THREAD[tone];
  return (
    <svg aria-hidden className="pointer-events-none absolute inset-0 overflow-visible" width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
      {runs.map((run, i) => (
        <Seam key={i} {...run} delay={delay + run.delay} W={W} H={H} still={still} go={go} tone={tone} />
      ))}
      {knots.map((k, i) => (
        <motion.g
          key={i}
          initial={still ? false : { opacity: 0, scale: 0.2 }}
          animate={still || go ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.2 }}
          transition={{ delay: still ? 0 : delay + k.delay, duration: 0.35, ease: "backOut" }}
          style={{ transformOrigin: `${k.x}px ${k.y}px` }}
        >
          <circle cx={k.x + 0.5} cy={k.y + 0.9} r={k.r} fill={c.shade} />
          <circle cx={k.x} cy={k.y} r={k.r} fill={c.body} />
          <circle cx={k.x - k.r * 0.3} cy={k.y - k.r * 0.35} r={k.r * 0.4} fill={c.light} />
        </motion.g>
      ))}
    </svg>
  );
}

/** One run of stitches, revealed as the needle (a point of light) sews along it. */
function Seam({ d, dash, w, delay, dur, W, H, still, go, tone }: Run & { W: number; H: number; still: boolean; go: boolean; tone: Tone }) {
  const id = useId().replace(/:/g, "");
  const path = useRef<SVGPathElement>(null);
  const prog = useMotionValue(still ? 1 : 0);
  const nx = useMotionValue(-50);
  const ny = useMotionValue(-50);
  const needle = useTransform(prog, (p) => (p > 0.001 && p < 0.999 ? 1 : 0));
  const c = THREAD[tone];
  useEffect(() => {
    if (still) return prog.set(1);
    if (!go) return;
    const off = prog.on("change", (p) => {
      const el = path.current;
      if (!el) return;
      const pt = el.getPointAtLength(p * el.getTotalLength());
      nx.set(pt.x);
      ny.set(pt.y);
    });
    const run = animate(prog, 1, { delay, duration: dur, ease: [0.45, 0.05, 0.55, 0.95] });
    return () => {
      run.stop();
      off();
    };
  }, [delay, dur, still, go, prog, nx, ny]);
  return (
    <g>
      <mask id={`m${id}`} maskUnits="userSpaceOnUse" x={-20} y={-20} width={W + 40} height={H + 40}>
        <motion.path d={d} fill="none" stroke="#fff" strokeWidth={w + 6} strokeLinecap="butt" style={{ pathLength: prog }} />
      </mask>
      <g mask={`url(#m${id})`} fill="none" strokeDasharray={dash} strokeLinecap="round">
        <path d={d} stroke={c.shade} strokeWidth={w} transform="translate(.5 .9)" />
        <path ref={path} d={d} stroke={c.body} strokeWidth={w} />
        <path d={d} stroke={c.light} strokeOpacity={c.lightO} strokeWidth={w * 0.42} transform="translate(-.25 -.35)" />
      </g>
      {!still && (
        <motion.g style={{ x: nx, y: ny, opacity: needle }}>
          <circle r={6} fill="rgba(246,222,160,.28)" />
          <circle r={1.7} fill="#fff7de" />
        </motion.g>
      )}
    </g>
  );
}

/* ── the back of the envelope, embroidered ─────────────────────────────── */

/** A seam just inside each fold of the pocket: together, a frame round the back. */
function FoldStitch({ W, H, tri, rose }: { W: number; H: number; tri: [number, number][]; rose?: boolean }) {
  const d = Math.max(6, W * 0.024);
  const runs: Run[] = [
    { d: pathOf(insetTri(tri, d)), dash: "3.6 2.4", w: 1.2, delay: 0, dur: 1 },
    { d: pathOf(insetTri(tri, d + 4)), dash: "1.4 2.6", w: 0.8, delay: 0, dur: 1 },
  ];
  const knots: Knot[] = insetTri(tri, d).map(([x, y]) => ({ x, y, r: 1.8, delay: 0 }));
  if (rose) {
    // a rosette and a little vine of knots on the bottom fold
    const cx = W / 2;
    const cy = H * 0.79;
    rosette(cx, cy, W * 0.03, 0, runs, knots);
    for (const sd of [-1, 1]) for (let i = 1; i <= 3; i++) knots.push({ x: cx + sd * (W * 0.045 + i * W * 0.035), y: cy, r: i === 2 ? 1.7 : 1.2, delay: 0 });
  }
  return <Stitchwork W={W} H={H} runs={runs} knots={knots} still />;
}

/** The flap: a seam along its curved edge and a sun of stitches round the button. */
function FlapStitch({ W, FH }: { W: number; FH: number }) {
  const sx = W / 300;
  const sy = FH / 112;
  const bez = (p0: number[], p1: number[], p2: number[], p3: number[], n: number) =>
    Array.from({ length: n }, (_, i) => {
      const t = i / n;
      const u = 1 - t;
      return [
        (u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0]) * sx,
        (u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]) * sy,
      ] as [number, number];
    });
  // the flap's outline, clockwise: top edge, then down its curves to the point and back up
  const outline: [number, number][] = [
    ...Array.from({ length: 30 }, (_, i) => [(i / 30) * W, 0] as [number, number]),
    [W, 4 * sy],
    ...bez([300, 4], [262, 48], [182, 82], [150, 112], 40),
    ...bez([150, 112], [118, 82], [38, 48], [0, 4], 40),
  ];
  const d = Math.max(7, W * 0.026);
  const runs: Run[] = [
    { d: pathOf(insetOutline(outline, d)), dash: "3.6 2.4", w: 1.2, delay: 0, dur: 1 },
    { d: pathOf(insetOutline(outline, d + 4)), dash: "1.4 2.6", w: 0.8, delay: 0, dur: 1 },
  ];
  const knots: Knot[] = [];
  // the brass button sits at the point: a ring and rays of stitches round it
  const bx = W / 2;
  const by = FH - W * 0.012;
  const r0 = W * 0.042;
  for (let i = 0; i < 16; i++) {
    const a = Math.PI + (i / 15) * Math.PI; // only the half above the point
    const r1 = r0 + W * (i % 2 ? 0.014 : 0.024);
    runs.push({ d: `M${bx + Math.cos(a) * r0} ${by + Math.sin(a) * r0} L${bx + Math.cos(a) * r1} ${by + Math.sin(a) * r1}`, dash: "40 0", w: 1, delay: 0, dur: 1 });
  }
  return <Stitchwork W={W} H={FH} runs={runs} knots={knots} still />;
}

/* ── the letter, embroidered ───────────────────────────────────────────── */

/** The folded letter's cover: a double frame, with the star at each corner. */
function CoverStitch({ W, H }: { W: number; H: number }) {
  const x0 = W * 0.05;
  const y0 = H * 0.05;
  const x1 = W - x0;
  const y1 = H - y0;
  const runs: Run[] = [
    { d: pathOf([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]), dash: "3.2 2.2", w: 1.1, delay: 0, dur: 1 },
    { d: pathOf([[x0 + 4, y0 + 4], [x1 - 4, y0 + 4], [x1 - 4, y1 - 4], [x0 + 4, y1 - 4]]), dash: "1.3 2.3", w: 0.75, delay: 0, dur: 1 },
  ];
  const knots: Knot[] = [];
  for (const [x, y] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) rosette(x, y, Math.max(4, W * 0.022), 0, runs, knots, 0.9);
  return <Stitchwork W={W} H={H} runs={runs} knots={knots} still tone="light" />;
}

/**
 * The open letter's frame, in two halves either side of the fold: once the
 * letter has unfolded, the needle sews it from the star at the top, down both
 * sides and across the fold, to meet at the bottom.
 */
function LetterFrame({ W, H, half, go, still }: { W: number; H: number; half: "top" | "bottom"; go: boolean; still: boolean }) {
  const x0 = W * 0.05;
  const x1 = W * 0.95;
  const runs: Run[] = [];
  const knots: Knot[] = [];
  const R = Math.max(4.5, W * 0.024);
  if (half === "top") {
    const y = H * 0.06;
    for (const [i, x] of [x0, x1].entries()) {
      const inset = x === x0 ? 4 : -4;
      runs.push({ d: `M${W / 2} ${y} H${x} V${H}`, dash: "3.4 2.2", w: 1.15, delay: i * 0.05, dur: 1.15 });
      runs.push({ d: `M${W / 2} ${y + 4} H${x + inset} V${H}`, dash: "1.3 2.4", w: 0.75, delay: 0.3, dur: 1.15 });
      rosette(x, y, R, 0.55, runs, knots, 0.95);
    }
  } else {
    const y = H * 0.94;
    for (const [i, x] of [x0, x1].entries()) {
      const inset = x === x0 ? 4 : -4;
      runs.push({ d: `M${x} 0 V${y} H${W / 2}`, dash: "3.4 2.2", w: 1.15, delay: 1.15 + i * 0.05, dur: 1.15 });
      runs.push({ d: `M${x + inset} 0 V${y - 4} H${W / 2}`, dash: "1.3 2.4", w: 0.75, delay: 1.45, dur: 1.15 });
      rosette(x, y, R, 1.75, runs, knots, 0.95);
    }
    rosette(W / 2, y, R * 0.8, 2.45, runs, knots, 0.9);
  }
  return <Stitchwork W={W} H={H} runs={runs} knots={knots} still={still} go={go} delay={0.35} tone="light" />;
}

/** A streak of light across the foil emblem, masked to its exact shape. */
/** The braided gold cord along the envelope's edge, which the threads became. */
function Cord({ W, H, opacity }: { W: number; H: number; opacity: MotionValue<number> }) {
  const P = 6;
  return (
    <motion.svg
      aria-hidden
      className="pointer-events-none absolute overflow-visible"
      style={{ left: -P, top: -P, opacity }}
      width={W + P * 2}
      height={H + P * 2}
    >
      <g fill="none" transform={`translate(${P} ${P})`}>
        <rect x={0.8} y={1.6} width={W} height={H} rx={4} stroke="rgba(0,0,0,.35)" strokeWidth={4.6} />
        <rect width={W} height={H} rx={4} stroke="#b8955a" strokeWidth={4.4} />
        <rect width={W} height={H} rx={4} stroke="#7d6033" strokeOpacity={0.55} strokeWidth={4.4} strokeDasharray="1.4 3.6" />
        <rect width={W} height={H} rx={4} stroke="#f3e1b0" strokeOpacity={0.8} strokeWidth={1.1} strokeDasharray="3 2" />
      </g>
    </motion.svg>
  );
}

function FoilGlint({ size }: { size: number }) {
  const mask = (() => {
    const svg = emblemSvg({ id: "glint", variant: "mono", color: "#000", detail: detailFor(size), pad: 6, title: "" });
    const url = `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`;
    return { maskImage: url, WebkitMaskImage: url, maskSize: "100% 100%", WebkitMaskSize: "100% 100%" } as const;
  })();
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute inset-0"
      style={{
        ...mask,
        background:
          "linear-gradient(115deg, transparent calc(var(--lx, 50) * 1.5% - 75%), rgba(255,246,222,.55) calc(var(--lx, 50) * 1.5% - 35%), transparent calc(var(--lx, 50) * 1.5% + 5%))",
      }}
    />
  );
}
