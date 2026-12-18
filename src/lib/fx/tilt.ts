/*
 * How the guest is holding their phone, as a gentle -1…1 tilt on each axis.
 *
 * One listener for the whole page. The neutral position follows the phone
 * slowly, so wherever it is held becomes "level" after a moment and only the
 * movement itself catches the light. iOS asks permission once: call
 * `requestTilt()` from inside a tap (the first tap on the envelope does).
 */

type Tilt = { x: number; y: number };
type Listener = (t: Tilt) => void;

const RANGE = 18; // degrees of tilt for a full -1…1
const listeners = new Set<Listener>();
let current: Tilt = { x: 0, y: 0 };
let base: { b: number; g: number } | null = null;
let started = false;
let live = false;

const clamp = (v: number) => Math.max(-1, Math.min(1, v));

function onOrientation(e: DeviceOrientationEvent) {
  if (e.beta == null || e.gamma == null) return;
  live = true;
  if (!base) base = { b: e.beta, g: e.gamma };
  // the neutral position drifts toward how the phone is held now
  base.b += (e.beta - base.b) * 0.012;
  base.g += (e.gamma - base.g) * 0.012;
  current = { x: clamp((e.gamma - base.g) / RANGE), y: clamp((e.beta - base.b) / RANGE) };
  listeners.forEach((l) => l(current));
}

function start() {
  if (started || typeof window === "undefined" || !("DeviceOrientationEvent" in window)) return;
  started = true;
  window.addEventListener("deviceorientation", onOrientation);
}

type WithPermission = { requestPermission?: () => Promise<"granted" | "denied"> };

/** Ask for motion access where needed (iOS). Must run inside a user gesture. */
export function requestTilt() {
  if (typeof window === "undefined" || !("DeviceOrientationEvent" in window)) return;
  if (!window.matchMedia("(pointer: coarse)").matches) return;
  const D = window.DeviceOrientationEvent as unknown as WithPermission;
  if (typeof D.requestPermission === "function") {
    D.requestPermission()
      .then((r) => r === "granted" && start())
      .catch(() => {});
  } else {
    start();
  }
}

/** Follow the tilt; returns an unsubscribe. Nothing arrives until permitted. */
export function onTilt(fn: Listener) {
  listeners.add(fn);
  // Android and desktop browsers need no permission: listen right away
  const D = typeof window !== "undefined" ? (window.DeviceOrientationEvent as unknown as WithPermission | undefined) : undefined;
  if (D && typeof D.requestPermission !== "function") start();
  return () => void listeners.delete(fn);
}

/** True once real readings have arrived. */
export const tiltLive = () => live;
