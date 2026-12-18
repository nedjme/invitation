"use client";

import {
  animate,
  motion,
  useAnimationFrame,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  type AnimationPlaybackControls,
  type MotionValue,
} from "framer-motion";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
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
import { SealFace } from "../brand/wax-seal";
import { Particles } from "../fx/particles";
import { Zellige } from "../ornaments";

/*
 * The opening: a real envelope in deep forest-green paper drifts down out of
 * the dark. Touch it and it turns over; break the brass seal and the flap
 * swings open, the letter is drawn out, the envelope falls away and the letter
 * unfolds in front of you. "Discover your invitation" then steps into it.
 *
 * Built from layered planes and CSS 3D transforms (no WebGL). The light
 * follows the pointer on desktop and the phone's own tilt on mobile, so the
 * foil, the brass frame and the wax catch it as the envelope moves. The seal
 * is broken by pressing and holding it.
 */

const SILK = [0.22, 1, 0.36, 1] as const;
const HINGE = [0.65, 0, 0.35, 1] as const;
const RATIO = 1.42; // envelope width : height
const HOLD = 1.05; // seconds of pressing to break the seal
const FLAP_DEPTH = 0.56; // flap height, as a share of the envelope's height
const FLAP = "M0 0 H300 V4 C 262 48, 182 82, 150 112 C 118 82, 38 48, 0 4 Z";
const flapMask = (d: string) => {
  const url = `url("data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 300 112' preserveAspectRatio='none'><path d='${d}'/></svg>`,
  )}")`;
  return { maskImage: url, WebkitMaskImage: url, maskSize: "100% 100%", WebkitMaskSize: "100% 100%" } as const;
};
const FLAP_MASK = flapMask(FLAP);

type Phase = "arrive" | "front" | "flipping" | "back" | "opening" | "letter" | "entering";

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
  /** The invitation underneath should mount now. */
  onReveal: () => void;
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
  const [sealBroken, setSealBroken] = useState(reduce);
  const [cracked, setCracked] = useState(reduce);
  const [nudge, setNudge] = useState(0);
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
  const tiltAmt = useMotionValue(reduce ? 0 : 1);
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

  // hold to break the seal
  const holdP = useMotionValue(0);
  const hold = useRef<{ anim: AnimationPlaybackControls | null; at: number }>({ anim: null, at: 0 });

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
      if (p !== "front" && p !== "arrive") return;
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

  useEffect(() => {
    if (reduce) return;
    later(1.9, () => phaseRef.current === "arrive" && setPhase("front"));
    // if nobody touches it, it turns over by itself (silently)
    later(5.2, () => void flip(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduce]);

  const open = useCallback(async () => {
    if (phaseRef.current !== "back") return;
    interact();
    setPhase("opening");
    const s = soundRef.current;
    s.play("seal");
    buzz([12, 36, 26]);
    setCracked(true);
    await wait(reduce ? 0 : 0.22);
    setSealBroken(true);
    await wait(0.3);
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
  }, [interact, H, LH, LT, fit, vh, reduce]);

  // ── press and hold the seal ───────────────────────────────────────────
  const holdStart = (e: React.PointerEvent) => {
    if (phaseRef.current !== "back" || (e.pointerType === "mouse" && e.button !== 0)) return;
    interact();
    hold.current.at = performance.now();
    hold.current.anim?.stop();
    soundRef.current.play("press");
    buzz(8);
    const left = HOLD * (1 - holdP.get());
    const anim = animate(holdP, 1, { duration: left, ease: "linear" });
    hold.current.anim = anim;
    anim.then(() => {
      if (hold.current.anim === anim && phaseRef.current === "back") void open();
    });
  };
  const holdEnd = () => {
    if (!hold.current.anim || phaseRef.current !== "back") return;
    hold.current.anim.stop();
    hold.current.anim = null;
    // a quick tap: show how it works
    if (performance.now() - hold.current.at < 280) setNudge((n) => n + 1);
    animate(holdP, 0, { duration: 0.45, ease: SILK });
  };

  const enter = useCallback(async () => {
    if (phaseRef.current !== "letter") return;
    interact();
    soundRef.current.play("reveal");
    setPhase("entering");
    onReveal();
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
    onReveal();
    await animate(sceneO, 0, { duration: 0.7 });
    onDone();
  }, [interact, onReveal, onDone, sceneO]);

  // ── content ───────────────────────────────────────────────────────────
  const [first1, last1] = splitName(view.partnerOne, view.partnerOneFirst);
  const [first2, last2] = splitName(view.partnerTwo, view.partnerTwoFirst);
  const longDate = formatDate(view.date, lang, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const dateLine = `${longDate.charAt(0).toUpperCase()}${longDate.slice(1)} · ${formatTime(view.time, lang)}`;
  const fs = LW / 24; // the letter's type is set in em of this

  const floating = phase === "arrive" || phase === "front" || phase === "back";
  const hint = phase === "front" || phase === "arrive" ? t.touchEnvelope : phase === "back" ? t.holdSeal : null;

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
        {/* arrival: drifting down out of the dark */}
        <motion.div
          initial={reduce ? false : { opacity: 0, y: -vh * 0.28, rotateZ: -9, rotateX: 34, scale: 0.92 }}
          animate={
            phase === "letter" || phase === "entering" || letterOut
              ? { opacity: 1, y: 0, rotateZ: 0, rotateX: 0, scale: 1 }
              : { opacity: 1, y: 0, rotateZ: -2.5, rotateX: 0, scale: 1 }
          }
          transition={{ duration: letterOut ? 1.4 : 2.2, ease: SILK }}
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
                    onClick={() => void flip(true)}
                    aria-label={t.touchEnvelope}
                    className="paper-forest absolute inset-0 cursor-pointer overflow-hidden rounded-[3px] outline-none"
                    style={{
                      boxShadow:
                        "0 40px 70px -30px rgba(0,0,0,.65), 0 14px 28px -14px rgba(0,0,0,.5), inset 0 1px 0 rgba(255,240,210,.1), inset 0 -1px 0 rgba(0,0,0,.35)",
                    }}
                  >
                    <span aria-hidden className="foil-frame absolute inset-[5.5%]" />
                    <span aria-hidden className="foil-frame foil-frame-faint absolute inset-[calc(5.5%+4px)]" />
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
                ) : (
                  <div
                    role="button"
                    tabIndex={0}
                    aria-label={t.breakSeal}
                    onPointerDown={reduce ? undefined : holdStart}
                    onPointerUp={holdEnd}
                    onPointerLeave={holdEnd}
                    onPointerCancel={holdEnd}
                    onClick={() => {
                      requestTilt();
                      if (reduce) void open();
                    }}
                    onContextMenu={(e) => e.preventDefault()}
                    onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && void open()}
                    className={`absolute inset-0 touch-none outline-none [-webkit-touch-callout:none] ${phase === "back" ? "cursor-pointer" : ""}`}
                  >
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
                        <div className="absolute inset-x-[5%] top-0 bottom-[6%] border-x border-b border-gold/40" />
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
                          <div className="absolute inset-[5%] border border-gold/45" />
                          <div className="absolute inset-[calc(5%+3px)] border border-gold/20" />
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
                          <div className="absolute inset-x-[5%] top-[6%] bottom-0 border-x border-t border-gold/40" />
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
                      <Fold clip="polygon(0 0, 53% 55%, 0 100%)" shade="linear-gradient(100deg, rgba(255,240,210,.06), rgba(0,0,0,.08))" shadow="drop-shadow(1.5px 0 2px rgba(0,0,0,.45))" />
                      <Fold clip="polygon(100% 0, 47% 55%, 100% 100%)" shade="linear-gradient(260deg, rgba(0,0,0,.02), rgba(0,0,0,.14))" shadow="drop-shadow(-1.5px 0 2px rgba(0,0,0,.45))" />
                      <Fold clip="polygon(0 100%, 50% 42%, 100% 100%)" shade="linear-gradient(0deg, rgba(255,240,210,.07), rgba(0,0,0,.04))" shadow="drop-shadow(0 -2px 3px rgba(0,0,0,.45))" />
                      <motion.div aria-hidden className="pointer-events-none absolute inset-0 mix-blend-soft-light" style={{ background: sheen }} />
                    </motion.div>

                    {/* the flap */}
                    <motion.div
                      className="absolute inset-x-0 top-0"
                      style={{ height: H * FLAP_DEPTH, transform: flapT, transformOrigin: "50% 0%", zIndex: flapZ, y: shellY, opacity: shellO }}
                    >
                      <motion.div className="absolute inset-0" style={{ opacity: flapOut, filter: "drop-shadow(0 5px 5px rgba(0,0,0,.45))" }}>
                        <div className="paper-forest absolute inset-0" style={FLAP_MASK} />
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

                    {/* the seal, at the flap's point */}
                    <div
                      className="absolute z-[6] -translate-x-1/2 -translate-y-1/2"
                      style={{ left: W / 2, top: H * FLAP_DEPTH - W * 0.01 }}
                    >
                      <Seal
                        size={Math.round(W * 0.23)}
                        broken={sealBroken}
                        cracked={cracked}
                        waiting={phase === "back"}
                        reduce={reduce}
                        hold={holdP}
                        nudge={nudge}
                      />
                    </div>
                  </div>
                )}
              </motion.div>
            </motion.div>
          </motion.div>
        </motion.div>
      </div>

      {/* prompts */}
      <div className="pointer-events-none absolute inset-x-0 bottom-[max(9%,calc(env(safe-area-inset-bottom)+3.5rem))] flex justify-center">
        <motion.p
          key={`${hint ?? "none"}-${nudge}`}
          className="font-serif text-[1.25rem] font-light text-[#f2e8cf]/85 italic"
          initial={{ opacity: 0, y: 6 }}
          animate={nudge && phase === "back" ? { opacity: 1, y: 0, scale: [1, 1.06, 1] } : { opacity: hint ? 1 : 0, y: 0 }}
          transition={{ duration: nudge && phase === "back" ? 0.6 : 1, delay: phase === "arrive" ? 1.6 : nudge ? 0 : 0.3 }}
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

function Fold({ clip, shade, shadow }: { clip: string; shade: string; shadow: string }) {
  return (
    <div className="absolute inset-0" style={{ filter: shadow }}>
      <div className="paper-forest absolute inset-0 overflow-hidden rounded-[3px]" style={{ clipPath: clip }}>
        <div className="absolute inset-0" style={{ background: shade }} />
      </div>
    </div>
  );
}

/* ── The seal: antique brass wax, the emblem pressed into it ───────────── */

const HALVES = {
  l: "polygon(0 0, 53% 0, 47% 21%, 56% 39%, 46% 58%, 55% 79%, 49% 100%, 0 100%)",
  r: "polygon(53% 0, 100% 0, 100% 100%, 49% 100%, 55% 79%, 46% 58%, 56% 39%, 47% 21%)",
};

/** Fine cracks that run through the wax the instant before it gives. */
const CRACKS = [
  "M53 2 L47 21 L56 39 L46 58 L55 79 L49 98",
  "M56 39 L70 33 L84 36",
  "M46 58 L30 64 L17 61",
  "M55 79 L67 86",
  "M47 21 L36 15",
];

// wax chips and gold dust, fixed so they never change between renders
const rand = (i: number, k: number) => {
  const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const CHIPS = Array.from({ length: 9 }, (_, i) => ({
  x: (rand(i, 1) - 0.5) * 1.6,
  up: 0.25 + rand(i, 2) * 0.45,
  fall: 2.2 + rand(i, 3) * 1.6,
  r: (rand(i, 4) - 0.5) * 540,
  s: 0.07 + rand(i, 5) * 0.08,
  d: rand(i, 6) * 0.08,
}));
const DUST = Array.from({ length: 26 }, (_, i) => {
  const a = (i / 26) * Math.PI * 2 + rand(i, 7) * 0.4;
  const d = 0.55 + rand(i, 8) * 0.9;
  return { x: Math.cos(a) * d, y: Math.sin(a) * d - 0.15, s: 2 + rand(i, 9) * 3, t: 0.8 + rand(i, 10) * 0.9 };
});

function Seal({
  size,
  broken,
  cracked,
  waiting,
  reduce,
  hold,
  nudge,
}: {
  size: number;
  broken: boolean;
  cracked: boolean;
  waiting: boolean;
  reduce: boolean;
  /** 0…1 while the guest presses the seal. */
  hold: MotionValue<number>;
  /** Bumps on a quick tap: the seal wobbles to say "hold me". */
  nudge: number;
}) {
  // the wax warms, presses down and starts to tremble as the guest holds it
  const jitter = useMotionValue(0);
  useAnimationFrame((t) => {
    const p = hold.get();
    jitter.set(p > 0.02 && !broken ? Math.sin(t / 22) * p * p * 1.6 : 0);
  });
  const press = useTransform(hold, [0, 1], [1, 0.94]);
  const heat = useTransform(hold, (p) => `brightness(${1 + p * 0.22}) saturate(${1 + p * 0.35})`);
  const glow = useTransform(hold, [0, 1], [0, 1]);
  const ring = useTransform(hold, [0, 0.02, 1], [0, 1, 1]);

  const half = (s: "l" | "r") => (
    <motion.div
      className="absolute inset-0"
      style={{ clipPath: HALVES[s] }}
      initial={false}
      animate={
        broken
          ? {
              x: [0, s === "l" ? -size * 0.06 : size * 0.06, s === "l" ? -size * 0.5 : size * 0.45],
              y: [0, -size * 0.04, size * 3.2],
              rotate: [0, s === "l" ? -6 : 6, s === "l" ? -48 : 40],
              opacity: [1, 1, 0],
            }
          : { x: 0, y: 0, rotate: 0, opacity: 1 }
      }
      transition={{ duration: 1.3, times: [0, 0.18, 1], ease: [0.45, 0, 0.85, 0.5] }}
    >
      <SealFace size={size} />
    </motion.div>
  );
  if (reduce && broken) return null;
  return (
    <div className="relative" style={{ width: size, height: size }}>
      {/* warmth gathering under the thumb */}
      <motion.span
        aria-hidden
        className="pointer-events-none absolute -inset-[70%] rounded-full"
        style={{
          opacity: broken ? 0 : glow,
          background: "radial-gradient(circle, rgba(255,214,140,.55), rgba(236,180,90,.18) 38%, transparent 66%)",
        }}
      />
      {waiting && !reduce && (
        <motion.span
          aria-hidden
          className="absolute inset-[-18%] rounded-full border border-[#ecd8a4]/60"
          animate={{ scale: [0.85, 1.25], opacity: [0.7, 0] }}
          transition={{ duration: 2.2, repeat: Infinity, ease: "easeOut" }}
        />
      )}
      {/* the hold ring fills as the seal is pressed */}
      {!broken && (
        <motion.svg aria-hidden viewBox="0 0 100 100" className="pointer-events-none absolute -inset-[26%] overflow-visible" style={{ opacity: ring }}>
          <circle cx="50" cy="50" r="47" fill="none" stroke="#ecd8a4" strokeOpacity={0.18} strokeWidth={1.2} />
          <motion.circle
            cx="50"
            cy="50"
            r="47"
            fill="none"
            stroke="#f3e1b0"
            strokeWidth={1.8}
            strokeLinecap="round"
            transform="rotate(-90 50 50)"
            style={{ pathLength: hold, filter: "drop-shadow(0 0 3px rgba(255,226,160,.9))" }}
          />
        </motion.svg>
      )}

      <motion.div
        key={nudge}
        className="absolute inset-0"
        animate={nudge && !broken ? { rotate: [0, -7, 6, -4, 2, 0] } : undefined}
        transition={{ duration: 0.55, ease: "easeOut" }}
      >
        <motion.div
          className="absolute inset-0"
          style={{
            x: jitter,
            scale: press,
            filter: heat,
          }}
        >
          <div
            className="absolute inset-0"
            style={{ filter: "drop-shadow(0 6px 7px rgba(0,0,0,.45)) drop-shadow(0 1px 1px rgba(0,0,0,.4))" }}
          >
            {half("l")}
            {half("r")}
          </div>
          {/* the cracks race through the wax */}
          {cracked && !broken && (
            <svg aria-hidden viewBox="0 0 100 100" className="absolute inset-0 overflow-visible">
              {CRACKS.map((d, i) => (
                <motion.path
                  key={i}
                  d={d}
                  fill="none"
                  stroke="#3d2b10"
                  strokeWidth={i ? 0.9 : 1.4}
                  strokeLinejoin="round"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.16, delay: i ? 0.05 : 0, ease: "easeOut" }}
                />
              ))}
            </svg>
          )}
        </motion.div>
      </motion.div>

      {/* chips of wax and a breath of gold dust */}
      {broken && !reduce && (
        <div aria-hidden className="pointer-events-none absolute inset-0">
          {CHIPS.map((c, i) => (
            <motion.span
              key={`c${i}`}
              className="absolute top-1/2 left-1/2"
              style={{
                width: size * c.s,
                height: size * c.s * 0.8,
                marginLeft: (-size * c.s) / 2,
                marginTop: (-size * c.s) / 2,
                background: "radial-gradient(circle at 35% 30%, #ecd9a6, #a98848 60%, #6d5228)",
                clipPath: "polygon(10% 20%, 60% 0, 100% 35%, 85% 90%, 30% 100%, 0 60%)",
              }}
              initial={{ x: 0, y: 0, rotate: 0, opacity: 1 }}
              animate={{
                x: [0, c.x * size * 0.6, c.x * size],
                y: [0, -c.up * size, c.fall * size],
                rotate: c.r,
                opacity: [1, 1, 0],
              }}
              transition={{ duration: 1.25, delay: c.d, times: [0, 0.22, 1], ease: [0.3, 0, 0.8, 0.6] }}
            />
          ))}
          {DUST.map((d, i) => (
            <motion.span
              key={`d${i}`}
              className="absolute top-1/2 left-1/2 rounded-full"
              style={{
                width: d.s,
                height: d.s,
                background: "#fff3cf",
                boxShadow: "0 0 6px 2px rgba(255,214,140,.8)",
              }}
              initial={{ x: 0, y: 0, opacity: 0, scale: 0.4 }}
              animate={{ x: d.x * size, y: [0, d.y * size, d.y * size + size * 0.35], opacity: [0, 1, 0], scale: [0.4, 1, 0.6] }}
              transition={{ duration: d.t, ease: "easeOut", times: [0, 0.35, 1] }}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/** A streak of light across the foil emblem, masked to its exact shape. */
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
