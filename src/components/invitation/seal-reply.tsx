"use client";

import { animate, motion, useMotionTemplate, useMotionValue, useTransform } from "framer-motion";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { buzz } from "@/lib/fx/haptics";
import type { Dict } from "@/lib/i18n";
import { formatDotted } from "@/lib/time";
import { useSound } from "../audio/sound";
import { SealFace } from "../brand/wax-seal";
import { Particles } from "../fx/particles";
import { Star8, Zellige } from "../ornaments";

const SILK = [0.22, 1, 0.36, 1] as const;
const HINGE = [0.65, 0, 0.35, 1] as const;
const RATIO = 1.42;
const FLAP_DEPTH = 0.56;
const FLAP = "M0 0 H300 V4 C 262 48, 182 82, 150 112 C 118 82, 38 48, 0 4 Z";
const FLAP_MASK = (() => {
  const url = `url("data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 300 112' preserveAspectRatio='none'><path d='${FLAP}'/></svg>`,
  )}")`;
  return { maskImage: url, WebkitMaskImage: url, maskSize: "100% 100%", WebkitMaskSize: "100% 100%" } as const;
})();

type Phase = "card" | "inserting" | "closed" | "stamping" | "flying";

/**
 * Right after a guest says yes: their reply card slides into a forest-green
 * envelope, the flap folds shut, and the guest presses the wax seal onto it
 * themselves. Gold leaf bursts from the seal and the envelope flies off to
 * the couple; the final scene follows.
 */
export function SealReply({
  name,
  attendees,
  date,
  t,
  onLeaf,
  onDone,
}: {
  name: string;
  attendees: number;
  date: string;
  t: Dict;
  /** The seal has landed: start the gold leaf from this point (viewport fractions). */
  onLeaf: (origin: { x: number; y: number }) => void;
  onDone: () => void;
}) {
  const { play } = useSound();
  const [vp, setVp] = useState({ vw: 390, vh: 844 });
  useLayoutEffect(() => setVp({ vw: document.documentElement.clientWidth, vh: window.innerHeight }), []);
  const { vw, vh } = vp;
  const EW = Math.round(Math.min(vw * 0.84, 400, vh * 0.4 * RATIO));
  const EH = EW / RATIO;
  const CW = EW * 0.88;
  const CH = EH * 0.84;
  const CT = EH * 0.08;
  const SEAL = Math.round(EW * 0.21);
  const fs = CW / 20;

  const [phase, setPhaseState] = useState<Phase>("card");
  const phaseRef = useRef<Phase>("card");
  const setPhase = (p: Phase) => {
    phaseRef.current = p;
    setPhaseState(p);
  };
  const [impact, setImpact] = useState(false);
  const sealRef = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  const cardY = useMotionValue(-(CH + EH * 0.14));
  const flapX = useMotionValue(180);
  const flapT = useMotionTemplate`perspective(1200px) rotateX(${flapX}deg)`;
  const flapOut = useTransform(flapX, (v) => (v < 90 ? 1 : 0));
  const flapIn = useTransform(flapX, (v) => (v < 90 ? 0 : 1));
  const flapZ = useTransform(flapX, (v) => (v < 90 ? 5 : 1));
  const flapShade = useTransform(flapX, [0, 90, 180], [0, 0.45, 0.1]);
  const sealY = useMotionValue(-EH * 0.5);
  const sealS = useMotionValue(1.3);
  const sealShadow = useTransform(sealY, [-EH * 0.5, 0], [0.12, 0.5]);
  const sealBlur = useTransform(sealY, [-EH * 0.5, 0], [14, 4]);
  // its shadow on the paper gathers as it comes down
  const spotO = useTransform(sealY, [-EH * 0.5, 0], [0.22, 0.55]);
  const spotS = useTransform(sealY, [-EH * 0.5, 0], [1.35, 0.95]);
  const shadowFilter = useMotionTemplate`drop-shadow(0 ${sealBlur}px ${sealBlur}px rgba(0,0,0,${sealShadow}))`;
  const fly = { x: useMotionValue(0), y: useMotionValue(0), r: useMotionValue(0), s: useMotionValue(1), o: useMotionValue(1) };
  const jolt = useMotionValue(0);

  // the card goes in and the flap folds shut by itself
  useEffect(() => {
    cardY.set(-(CH + EH * 0.14));
    let live = true;
    (async () => {
      await new Promise((r) => setTimeout(r, 1300));
      if (!live) return;
      setPhase("inserting");
      play("paper");
      await animate(cardY, 0, { duration: 1.15, ease: [0.5, 0, 0.25, 1] });
      if (!live) return;
      play("paper");
      await animate(flapX, 0, { duration: 0.95, ease: HINGE });
      if (!live) return;
      setPhase("closed");
      button.current?.focus({ preventScroll: true });
    })();
    return () => {
      live = false;
    };
    // run once, with the geometry of the first layout
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [EW]);

  const stamp = async () => {
    if (phaseRef.current !== "closed") return;
    setPhase("stamping");
    // down onto the paper, a squash, and back
    void animate(sealS, [1.3, 0.88, 1.04, 1], { duration: 0.5, times: [0, 0.45, 0.72, 1], ease: "easeOut" });
    await animate(sealY, 0, { duration: 0.24, ease: [0.55, 0, 1, 0.45] });
    play("stamp");
    buzz([24, 30, 12]);
    setImpact(true);
    void animate(jolt, [0, 5, -1, 0], { duration: 0.4, ease: "easeOut" });
    const r = sealRef.current?.getBoundingClientRect();
    onLeaf(r ? { x: (r.left + r.width / 2) / window.innerWidth, y: (r.top + r.height / 2) / window.innerHeight } : { x: 0.5, y: 0.5 });
    await new Promise((res) => setTimeout(res, 1400));
    // off it goes, to the couple
    setPhase("flying");
    play("whoosh");
    void animate(fly.r, [0, -5, 18], { duration: 1.25, times: [0, 0.25, 1], ease: "easeInOut" });
    void animate(fly.s, [1, 1.04, 0.42], { duration: 1.25, times: [0, 0.25, 1], ease: "easeIn" });
    void animate(fly.x, [0, -12, vw * 0.62], { duration: 1.25, times: [0, 0.25, 1], ease: [0.5, 0, 0.8, 0.3] });
    void animate(fly.o, [1, 1, 0], { duration: 1.25, times: [0, 0.7, 1] });
    await animate(fly.y, [0, 14, -vh * 0.85], { duration: 1.25, times: [0, 0.25, 1], ease: [0.5, 0, 0.8, 0.3] });
    onDone();
  };

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={t.sealTitle}
      className="plaster-dark fixed inset-0 z-[52] overflow-hidden text-[#f2e8cf] select-none"
      style={{ background: "radial-gradient(120% 90% at 50% 42%, #3a5041 0%, #2c3d32 45%, #1a251e 100%)" }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.9, delay: 0.2 } }}
      transition={{ duration: 0.7 }}
    >
      <Particles density={0.5} className="!fixed" />
      <div
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-1/2 h-[120vmin] w-[120vmin] -translate-x-1/2 -translate-y-1/2"
        style={{ background: "radial-gradient(circle, rgba(242,217,160,.16), rgba(242,217,160,.05) 38%, transparent 62%)" }}
      />

      <motion.p
        className="absolute inset-x-0 top-[max(12%,calc(env(safe-area-inset-top)+3rem))] text-center font-serif text-[1.65rem] font-light text-[#ddcb9f] italic"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: phase === "flying" ? 0 : 1, y: 0 }}
        transition={{ duration: 1, delay: phase === "flying" ? 0 : 0.4 }}
      >
        {t.sealTitle}
      </motion.p>

      <div className="absolute inset-0 flex items-center justify-center" style={{ paddingTop: CH * 0.55 }}>
        <motion.div style={{ x: fly.x, y: fly.y, rotate: fly.r, scale: fly.s, opacity: fly.o }}>
          <motion.div style={{ y: jolt, width: EW, height: EH }} className="relative" onClick={() => void stamp()}>
            {/* inside of the envelope */}
            <div
              className="paper-forest absolute inset-0 rounded-[3px]"
              style={{ boxShadow: "0 40px 70px -30px rgba(0,0,0,.65), 0 14px 28px -14px rgba(0,0,0,.5)" }}
            >
              <div className="absolute inset-0 rounded-[3px] bg-gradient-to-b from-black/55 via-black/25 to-black/10" />
            </div>

            {/* the guest's reply card */}
            <motion.div
              className="paper-cotton absolute z-[2] flex flex-col items-center justify-center overflow-hidden rounded-[2px] text-center text-ink"
              style={{
                left: (EW - CW) / 2,
                top: CT,
                width: CW,
                height: CH,
                y: cardY,
                fontSize: fs,
                boxShadow: "0 24px 40px -24px rgba(0,0,0,.6), 0 2px 5px rgba(0,0,0,.2)",
              }}
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.9, delay: 0.25, ease: SILK }}
            >
              <div className="absolute inset-[5%] border border-gold/45" />
              <div className="absolute inset-[calc(5%+3px)] border border-gold/20" />
              <Star8 size={Math.round(fs * 0.9)} className="text-gold" />
              <span className="mt-[0.5em] font-sans text-[0.55em] font-medium tracking-[0.4em] text-gold-deep uppercase">RSVP</span>
              <span className="mt-[0.35em] max-w-[85%] truncate font-serif text-[1.9em] leading-[1.15] font-light italic">{name}</span>
              <span className="mt-[0.2em] font-serif text-[1.05em] text-ink-soft">{t.replyCard}</span>
              <span className="mt-[0.7em] font-sans text-[0.58em] font-medium tracking-[0.32em] text-accent uppercase">
                {t.replyFor(attendees)} · {formatDotted(date)}
              </span>
            </motion.div>

            {/* the pocket */}
            <div className="absolute inset-0 z-[3]">
              <Fold clip="polygon(0 0, 53% 55%, 0 100%)" shade="linear-gradient(100deg, rgba(255,240,210,.06), rgba(0,0,0,.08))" shadow="drop-shadow(1.5px 0 2px rgba(0,0,0,.45))" />
              <Fold clip="polygon(100% 0, 47% 55%, 100% 100%)" shade="linear-gradient(260deg, rgba(0,0,0,.02), rgba(0,0,0,.14))" shadow="drop-shadow(-1.5px 0 2px rgba(0,0,0,.45))" />
              <Fold clip="polygon(0 100%, 50% 42%, 100% 100%)" shade="linear-gradient(0deg, rgba(255,240,210,.07), rgba(0,0,0,.04))" shadow="drop-shadow(0 -2px 3px rgba(0,0,0,.45))" />
            </div>

            {/* the flap */}
            <motion.div className="absolute inset-x-0 top-0" style={{ height: EH * FLAP_DEPTH, transform: flapT, transformOrigin: "50% 0%", zIndex: flapZ }}>
              <motion.div className="absolute inset-0" style={{ opacity: flapOut, filter: "drop-shadow(0 5px 5px rgba(0,0,0,.45))" }}>
                <div className="paper-forest absolute inset-0" style={FLAP_MASK} />
                <svg viewBox="0 0 300 112" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden>
                  <path d="M0 4 C 38 48, 118 82, 150 112 C 182 82, 262 48, 300 4" fill="none" stroke="#c5a66d" strokeOpacity={0.5} strokeWidth={0.8} vectorEffect="non-scaling-stroke" />
                </svg>
              </motion.div>
              <motion.div className="absolute inset-0" style={{ opacity: flapIn, scaleY: -1 }}>
                <div className="paper-forest absolute inset-0" style={FLAP_MASK} />
                <div className="absolute inset-x-[3%] top-[5%] bottom-[8%] overflow-hidden bg-[#eae2d4]" style={FLAP_MASK}>
                  <Zellige color="#b8955a" opacity={0.5} size={22} />
                </div>
              </motion.div>
              <motion.div aria-hidden className="pointer-events-none absolute inset-0 bg-black" style={{ ...FLAP_MASK, opacity: flapShade }} />
            </motion.div>

            {/* the seal, waiting above the flap's point, then pressed home */}
            <div className="absolute z-[6] -translate-x-1/2 -translate-y-1/2" style={{ left: EW / 2, top: EH * FLAP_DEPTH - EW * 0.01 }}>
              <motion.span
                aria-hidden
                className="pointer-events-none absolute inset-[4%] rounded-full bg-black blur-[6px]"
                style={{ opacity: phase === "card" || phase === "inserting" ? 0 : spotO, scale: spotS, y: SEAL * 0.06 }}
              />
              <motion.div
                ref={sealRef}
                className="relative cursor-pointer"
                style={{ width: SEAL, height: SEAL, y: sealY, scale: sealS, filter: shadowFilter, ["--lx" as string]: 36, ["--ly" as string]: 28 }}
                initial={{ opacity: 0 }}
                animate={
                  phase === "closed"
                    ? { opacity: 1, rotate: [0, -3, 3, 0] }
                    : { opacity: phase === "card" || phase === "inserting" ? 0 : 1, rotate: 0 }
                }
                transition={phase === "closed" ? { opacity: { duration: 0.6 }, rotate: { duration: 3, repeat: Infinity, ease: "easeInOut" } } : { duration: 0.3 }}
              >
                <SealFace size={SEAL} />
              </motion.div>
              {/* a ring of light where it lands */}
              {impact && (
                <>
                  <motion.span
                    aria-hidden
                    className="pointer-events-none absolute top-1/2 left-1/2 rounded-full border-2 border-[#f3e1b0]"
                    style={{ width: SEAL, height: SEAL, marginLeft: -SEAL / 2, marginTop: -SEAL / 2 }}
                    initial={{ scale: 0.9, opacity: 0.9 }}
                    animate={{ scale: 2.8, opacity: 0 }}
                    transition={{ duration: 0.9, ease: "easeOut" }}
                  />
                  <motion.span
                    aria-hidden
                    className="pointer-events-none absolute top-1/2 left-1/2 rounded-full"
                    style={{
                      width: SEAL * 5,
                      height: SEAL * 5,
                      marginLeft: -SEAL * 2.5,
                      marginTop: -SEAL * 2.5,
                      background: "radial-gradient(circle, rgba(255,232,180,.55), rgba(236,190,110,.16) 35%, transparent 65%)",
                    }}
                    initial={{ scale: 0.3, opacity: 0 }}
                    animate={{ scale: 1.1, opacity: [0, 1, 0] }}
                    transition={{ duration: 1.6, ease: "easeOut" }}
                  />
                </>
              )}
            </div>
          </motion.div>
        </motion.div>
      </div>

      <div className="absolute inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+5.25rem)] flex flex-col items-center gap-4 px-6 sm:bottom-[max(7%,calc(env(safe-area-inset-bottom)+1.5rem))]">
        <motion.p
          className="font-serif text-[1.2rem] font-light text-[#f2e8cf]/85 italic"
          animate={{ opacity: phase === "closed" ? 1 : 0, y: phase === "closed" ? 0 : 6 }}
          transition={{ duration: 0.8 }}
        >
          {t.sealHint}
        </motion.p>
        <motion.button
          ref={button}
          type="button"
          onClick={() => void stamp()}
          disabled={phase !== "closed"}
          className="rounded-full border border-[#c5a66d]/60 bg-[#1f2b23]/40 px-8 py-4 font-sans text-[0.66rem] font-medium tracking-[0.32em] text-[#f6ecd2] uppercase backdrop-blur-sm transition-colors duration-700 hover:border-[#ddcb9f] hover:bg-[#c5a66d]/15"
          animate={{ opacity: phase === "closed" ? 1 : 0, y: phase === "closed" ? 0 : 10 }}
          transition={{ duration: 0.8, delay: phase === "closed" ? 0.3 : 0, ease: SILK }}
          style={{ pointerEvents: phase === "closed" ? "auto" : "none" }}
        >
          {t.sealAction}
        </motion.button>
      </div>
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
