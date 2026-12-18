/*
 * The invitation's sound identity, synthesised in the browser (Web Audio).
 *
 * Nothing is downloaded and nothing is licensed: every sound below is
 * generated from first principles —
 *   • oud-like plucks: Karplus–Strong strings, soft excitation, warm body;
 *   • qanun-like flurries: brighter, shorter strings in quick tremolo;
 *   • a warm drone pad on D and A, breathing through a slow filter;
 *   • metallic chimes: inharmonic partials, long decay;
 *   • a soft frame-drum (bendir) "doum", air and paper textures from noise.
 * The melodic material moves in D Hijaz (D E♭ F♯ G A B♭ C), used sparingly.
 *
 * Any sound can be replaced by a real recording: list it in ./manifest.ts.
 */
import { SFX_FILES, type Sfx } from "./manifest";

export type { Sfx };

// D Hijaz, two octaves from D3
const SCALE = [146.83, 155.56, 185.0, 196.0, 220.0, 233.08, 261.63, 293.66, 311.13, 369.99, 392.0, 440.0, 466.16, 523.25, 587.33];
// short, composed-sounding figures (scale degrees, durations in beats)
const MOTIFS: [number[], number[]][] = [
  [[4, 3, 2, 1, 0], [0.5, 0.25, 0.25, 0.75, 2]],
  [[0, 1, 2, 1, 0], [0.75, 0.25, 1, 0.5, 2]],
  [[2, 3, 4, 5, 4], [0.5, 0.5, 0.5, 0.25, 2]],
  [[7, 6, 5, 4], [0.5, 0.5, 0.75, 2.5]],
  [[4, 4, 5, 4, 3, 2], [0.25, 0.25, 0.5, 0.5, 0.5, 2]],
  [[0, 4, 3, 2], [1, 0.75, 0.25, 2.5]],
];

type Levels = { on: boolean; music: number; sfx: number };

/* ── phones ─────────────────────────────────────────────────────────────
 * On an iPhone, Web Audio is silenced by the ring/silent switch unless the
 * page asks for "playback" audio, as a music player does. Safari 17+ has an
 * API for that; older iOS only switches when a media element is playing, so
 * there we loop an inaudible clip while the guest has sound on.
 */
type Session = { type: string };
let keepAlive: HTMLAudioElement | null = null;

const isIOS = () =>
  /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

/** Half a second of silence, as a tiny WAV. */
function silence() {
  const n = 4000;
  const b = new Uint8Array(44 + n);
  const v = new DataView(b.buffer);
  const str = (o: number, x: string) => [...x].forEach((c, i) => (b[o + i] = c.charCodeAt(0)));
  str(0, "RIFF");
  v.setUint32(4, 36 + n, true);
  str(8, "WAVEfmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, 8000, true);
  v.setUint32(28, 8000, true);
  v.setUint16(32, 1, true);
  v.setUint16(34, 8, true);
  str(36, "data");
  v.setUint32(40, n, true);
  b.fill(128, 44);
  let bin = "";
  b.forEach((x) => (bin += String.fromCharCode(x)));
  return `data:audio/wav;base64,${btoa(bin)}`;
}

/** Ask the phone to play this page's sound even with the silent switch on. */
function playThroughSilentSwitch(on: boolean) {
  const session = (navigator as Navigator & { audioSession?: Session }).audioSession;
  if (session) {
    try {
      if (session.type !== "playback") session.type = "playback";
    } catch {
      /* not allowed here: nothing to do */
    }
    return;
  }
  if (!isIOS()) return;
  if (!on) return keepAlive?.pause();
  if (!keepAlive) {
    keepAlive = new Audio(silence());
    keepAlive.loop = true;
    keepAlive.setAttribute("playsinline", "");
    keepAlive.setAttribute("x-webkit-airplay", "deny");
  }
  if (keepAlive.paused) void keepAlive.play().catch(() => {});
}

export class AudioEngine {
  readonly ctx: AudioContext;
  private master: GainNode;
  private musicBus: GainNode;
  private sfxBus: GainNode;
  private reverbIn: GainNode;
  private noise: AudioBuffer;
  private strings = new Map<string, AudioBuffer>();
  private files = new Map<Sfx, AudioBuffer | null>();
  private scoreTimer: number | null = null;
  private padNodes: AudioScheduledSourceNode[] = [];
  private padGain: GainNode | null = null;
  private trackEl: HTMLAudioElement | null = null;
  private trackGain: GainNode | null = null;
  private levels: Levels = { on: true, music: 0.7, sfx: 0.8 };
  private onVisibility = () => {
    if (document.hidden) {
      void this.ctx.suspend();
      keepAlive?.pause();
    } else if (this.levels.on) void this.ctx.resume().catch(() => {});
  };

  constructor() {
    playThroughSilentSwitch(true);
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new Ctx({ latencyHint: "interactive" });
    const c = this.ctx;

    const limiter = c.createDynamicsCompressor();
    limiter.threshold.value = -10;
    limiter.knee.value = 8;
    limiter.ratio.value = 6;
    limiter.attack.value = 0.004;
    limiter.release.value = 0.25;
    limiter.connect(c.destination);

    this.master = c.createGain();
    this.master.gain.value = 0;
    this.master.connect(limiter);

    this.musicBus = c.createGain();
    this.sfxBus = c.createGain();
    this.musicBus.connect(this.master);
    this.sfxBus.connect(this.master);

    // a soft, dark hall
    const verb = c.createConvolver();
    verb.buffer = this.impulse(3.2, 2.6);
    const verbTone = c.createBiquadFilter();
    verbTone.type = "lowpass";
    verbTone.frequency.value = 4200;
    this.reverbIn = c.createGain();
    this.reverbIn.gain.value = 0.9;
    this.reverbIn.connect(verb);
    verb.connect(verbTone);
    verbTone.connect(this.master);

    this.noise = this.noiseBuffer(2);
    document.addEventListener("visibilitychange", this.onVisibility);
  }

  /* ── lifecycle & levels ──────────────────────────────────────────────── */

  /**
   * Must be called from a user gesture (a tap that ends, a click, a key):
   * phones refuse sound started from a finger merely going down or moving.
   * Safe to call on every gesture; it only does work while something sleeps.
   */
  resume() {
    if (this.levels.on) playThroughSilentSwitch(true);
    if (this.ctx.state !== "running") {
      void this.ctx.resume().catch(() => {});
      // the old iOS kick: a silent sound started inside the gesture
      try {
        const s = this.ctx.createBufferSource();
        s.buffer = this.ctx.createBuffer(1, 1, 22050);
        s.connect(this.ctx.destination);
        s.start(0);
      } catch {
        /* ignore */
      }
    }
    // a track whose first play() was refused gets another chance now
    if (this.trackEl?.paused && this.levels.on) void this.trackEl.play().catch(() => {});
    void this.loadFiles();
  }

  /** True when nothing is waiting for a gesture to be heard. */
  get awake() {
    return this.ctx.state === "running" && !this.trackEl?.paused;
  }

  setLevels(l: Levels) {
    this.levels = l;
    const t = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setTargetAtTime(l.on ? 0.9 : 0, t, l.on ? 0.25 : 0.12);
    this.musicBus.gain.setTargetAtTime(l.music, t, 0.2);
    this.sfxBus.gain.setTargetAtTime(l.sfx, t, 0.1);
    if (this.trackEl) this.trackEl.volume = l.on ? l.music * 0.8 : 0;
    if (l.on && this.ctx.state === "suspended" && !document.hidden) void this.ctx.resume();
    // fully silent: let the audio thread rest once the fade has finished
    if (!l.on)
      window.setTimeout(() => {
        if (this.levels.on) return;
        void this.ctx.suspend();
        playThroughSilentSwitch(false);
      }, 900);
  }

  dispose() {
    this.stopMusic();
    keepAlive?.pause();
    document.removeEventListener("visibilitychange", this.onVisibility);
    void this.ctx.close();
  }

  /* ── music ───────────────────────────────────────────────────────────── */

  /** The generative score, or the couple's own track when one is set. */
  startMusic(trackUrl?: string | null) {
    if (this.scoreTimer != null || this.trackEl) return;
    if (trackUrl) return this.startTrack(trackUrl);
    this.startPad();
    let next = this.ctx.currentTime + 2.5;
    let n = 0;
    const tick = () => {
      // schedule a little ahead of time; never more than one phrase queued
      if (next < this.ctx.currentTime + 1.5) {
        n++;
        if (n % 4 === 0) this.qanunFlurry(next);
        else next = this.oudPhrase(next);
        next += 4 + Math.random() * 5;
      }
      this.scoreTimer = window.setTimeout(tick, 400);
    };
    tick();
  }

  stopMusic() {
    if (this.scoreTimer != null) window.clearTimeout(this.scoreTimer);
    this.scoreTimer = null;
    const t = this.ctx.currentTime;
    this.padGain?.gain.setTargetAtTime(0, t, 0.8);
    const nodes = this.padNodes;
    this.padNodes = [];
    nodes.forEach((n) => n.stop(t + 4));
    if (this.trackEl) {
      const el = this.trackEl;
      this.trackGain?.gain.setTargetAtTime(0, t, 0.6);
      window.setTimeout(() => el.pause(), 2500);
      this.trackEl = null;
    }
  }

  private startTrack(url: string) {
    const el = new Audio();
    el.loop = true;
    el.preload = "auto";
    const sameOrigin = url.startsWith("/") || url.startsWith(window.location.origin);
    el.src = url;
    if (sameOrigin) {
      // routed through the mixer so the music slider works everywhere (incl. iOS)
      const src = this.ctx.createMediaElementSource(el);
      this.trackGain = this.ctx.createGain();
      this.trackGain.gain.value = 0;
      src.connect(this.trackGain);
      this.trackGain.connect(this.musicBus);
      this.trackGain.gain.setTargetAtTime(0.8, this.ctx.currentTime, 1.2);
    } else {
      el.volume = this.levels.on ? this.levels.music * 0.8 : 0;
    }
    this.trackEl = el;
    void el.play().catch(() => {});
  }

  private startPad() {
    const c = this.ctx;
    const t = c.currentTime;
    const gain = c.createGain();
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(0.06, t, 2.5);
    const lp = c.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 520;
    lp.Q.value = 0.4;
    const lfo = c.createOscillator();
    lfo.frequency.value = 0.045;
    const lfoAmt = c.createGain();
    lfoAmt.gain.value = 220;
    lfo.connect(lfoAmt).connect(lp.frequency);
    lp.connect(gain);
    gain.connect(this.musicBus);
    const send = c.createGain();
    send.gain.value = 0.5;
    gain.connect(send).connect(this.reverbIn);

    const voices: [number, number][] = [
      [73.42, -6], [73.42, 5], [110, 3], [146.83, -4], [220, 7],
    ];
    voices.forEach(([f, cents], i) => {
      const o = c.createOscillator();
      o.type = i < 2 ? "sawtooth" : "triangle";
      o.frequency.value = f;
      o.detune.value = cents;
      const v = c.createGain();
      v.gain.value = i < 2 ? 0.35 : 0.5;
      o.connect(v).connect(lp);
      o.start(t);
      this.padNodes.push(o);
    });
    // soft air
    const air = c.createBufferSource();
    air.buffer = this.noise;
    air.loop = true;
    const bp = c.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 900;
    bp.Q.value = 0.6;
    const airGain = c.createGain();
    airGain.gain.value = 0.012;
    air.connect(bp).connect(airGain).connect(this.musicBus);
    air.start(t);
    lfo.start(t);
    this.padNodes.push(air, lfo);
    this.padGain = gain;
  }

  private oudPhrase(at: number) {
    const [degrees, beats] = MOTIFS[Math.floor(Math.random() * MOTIFS.length)];
    const beat = 0.42 + Math.random() * 0.1;
    const octave = Math.random() < 0.3 ? 7 : 0;
    let t = at;
    degrees.forEach((d, i) => {
      this.pluck(SCALE[Math.min(SCALE.length - 1, d + octave)], t, { bus: this.musicBus, gain: 0.32, bright: 0.35, send: 0.35 });
      t += beats[i] * beat;
    });
    return t;
  }

  private qanunFlurry(at: number) {
    const start = 7 + Math.floor(Math.random() * 3);
    for (let i = 0; i < 9; i++) {
      const d = start + (i % 3 === 2 ? -1 : Math.floor(i / 3));
      this.pluck(SCALE[Math.min(SCALE.length - 1, d)], at + i * 0.075, { bus: this.musicBus, gain: 0.1, bright: 0.8, send: 0.6, decay: 0.9 });
    }
  }

  /* ── sound effects ───────────────────────────────────────────────────── */

  play(name: Sfx) {
    const file = this.files.get(name);
    if (file) return this.playBuffer(file);
    const t = this.ctx.currentTime + 0.02;
    switch (name) {
      case "ambience":
        this.swell(t, 3.5, 0.05);
        this.chime(t + 0.2, 1174.66, 0.05, 5);
        break;
      case "lines": {
        // a rising qanun glissando with a shimmer of air under it
        this.air(t, 2.6, 400, 5200, 0.05);
        [7, 8, 9, 10, 11, 12, 13, 14].forEach((d, i) =>
          this.pluck(SCALE[d], t + i * 0.16 + Math.random() * 0.02, { gain: 0.12, bright: 0.85, send: 0.7, decay: 1.4 }),
        );
        break;
      }
      case "emblem":
        this.doum(t, 0.55);
        [587.33, 880, 1174.66].forEach((f, i) => this.chime(t + i * 0.05, f, 0.12 - i * 0.025, 4.5));
        break;
      case "reveal":
        this.air(t, 1.6, 300, 3800, 0.09);
        this.swell(t + 0.1, 3, 0.07);
        [293.66, 369.99, 440, 587.33, 880].forEach((f, i) => this.chime(t + 0.35 + i * 0.09, f, 0.07, 3.5));
        break;
      case "paper":
        this.paper(t);
        break;
      case "flip":
        // the envelope turning over: a soft sweep of air and paper
        this.air(t, 0.7, 900, 2600, 0.07);
        this.paper(t + 0.12);
        break;
      case "untie":
        // silk sliding free: a quick bright hiss and a soft high note
        this.air(t, 0.55, 2400, 6200, 0.06);
        this.paper(t + 0.05);
        this.chime(t + 0.1, 1567.98, 0.04, 2.5);
        break;
      case "stamp":
        // the seal pressed home: a soft thud, a squeeze of wax, a bright ring
        this.doum(t, 0.45);
        this.air(t + 0.03, 0.35, 500, 260, 0.06);
        [880, 1318.5, 1760].forEach((f, i) => this.chime(t + 0.12 + i * 0.06, f, 0.07 - i * 0.015, 4));
        break;
      case "whoosh":
        this.air(t, 1.1, 500, 3600, 0.1);
        this.paper(t);
        break;
      case "unfold":
        this.paper(t);
        this.paper(t + 0.32);
        this.swell(t + 0.2, 2.4, 0.045);
        break;
      case "accept":
        this.doum(t, 0.35);
        [0, 2, 4, 7].forEach((d, i) => this.pluck(SCALE[d], t + i * 0.13, { gain: 0.3, bright: 0.4, send: 0.45 }));
        [880, 1318.5].forEach((f, i) => this.chime(t + 0.55 + i * 0.12, f, 0.08, 4));
        break;
      case "confirm":
        this.swell(t, 4, 0.06);
        [146.83, 220, 293.66].forEach((f) => this.pluck(f, t + 0.05, { gain: 0.22, bright: 0.3, send: 0.5, decay: 2.2 }));
        [587.33, 880, 1174.66, 1760].forEach((f, i) => this.chime(t + 0.3 + i * 0.18, f, 0.075, 5));
        break;
    }
  }

  private async loadFiles() {
    if (this.files.size) return;
    for (const [name, url] of Object.entries(SFX_FILES) as [Sfx, string][]) {
      this.files.set(name, null);
      try {
        const res = await fetch(url);
        if (!res.ok) continue;
        this.files.set(name, await this.ctx.decodeAudioData(await res.arrayBuffer()));
      } catch {
        /* keep the synthesised version */
      }
    }
  }

  private playBuffer(buf: AudioBuffer) {
    const s = this.ctx.createBufferSource();
    s.buffer = buf;
    s.connect(this.sfxBus);
    s.start();
  }

  /* ── instruments ─────────────────────────────────────────────────────── */

  private pluck(
    freq: number,
    at: number,
    o: { bus?: AudioNode; gain?: number; bright?: number; send?: number; decay?: number } = {},
  ) {
    const { bus = this.sfxBus, gain = 0.2, bright = 0.5, send = 0.4, decay = 1.6 } = o;
    const c = this.ctx;
    const src = c.createBufferSource();
    src.buffer = this.string(freq, bright, decay);
    // body resonance of a short-necked lute
    const body = c.createBiquadFilter();
    body.type = "peaking";
    body.frequency.value = 280;
    body.Q.value = 1.1;
    body.gain.value = 5;
    const tone = c.createBiquadFilter();
    tone.type = "lowpass";
    tone.frequency.value = 2200 + bright * 4000;
    const g = c.createGain();
    g.gain.value = gain;
    src.connect(body).connect(tone).connect(g);
    g.connect(bus);
    const s = c.createGain();
    s.gain.value = send;
    g.connect(s).connect(this.reverbIn);
    src.start(at);
  }

  /** Karplus–Strong string, cached per pitch/brightness. */
  private string(freq: number, bright: number, decay: number) {
    const key = `${freq.toFixed(2)}:${bright}:${decay}`;
    const cached = this.strings.get(key);
    if (cached) return cached;
    const sr = this.ctx.sampleRate;
    const len = Math.floor(sr * decay);
    const buf = this.ctx.createBuffer(1, len, sr);
    const out = buf.getChannelData(0);
    const N = Math.max(2, Math.round(sr / freq));
    const ring = new Float32Array(N);
    // excitation: noise softened by a one-pole filter (a plectrum, not a pick)
    let prev = 0;
    const soft = 0.75 - bright * 0.6;
    for (let i = 0; i < N; i++) {
      const w = Math.random() * 2 - 1;
      prev = prev * soft + w * (1 - soft);
      ring[i] = prev;
    }
    const damp = 0.996 - (1 - bright) * 0.004;
    let idx = 0;
    for (let i = 0; i < len; i++) {
      const a = ring[idx];
      const b = ring[(idx + 1) % N];
      const v = 0.5 * (a + b) * damp;
      out[i] = a;
      ring[idx] = v;
      idx = (idx + 1) % N;
    }
    // fade the tail
    const fade = Math.floor(sr * 0.08);
    for (let i = 0; i < fade; i++) out[len - 1 - i] *= i / fade;
    this.strings.set(key, buf);
    return buf;
  }

  private chime(at: number, freq: number, gain: number, decay: number) {
    const c = this.ctx;
    const partials: [number, number, number][] = [
      [1, 1, 1],
      [2.76, 0.45, 0.55],
      [5.4, 0.22, 0.3],
      [8.93, 0.1, 0.16],
    ];
    const out = c.createGain();
    out.gain.value = gain;
    out.connect(this.sfxBus);
    const s = c.createGain();
    s.gain.value = 0.8;
    out.connect(s).connect(this.reverbIn);
    partials.forEach(([ratio, amp, life]) => {
      const o = c.createOscillator();
      o.frequency.value = freq * ratio;
      const g = c.createGain();
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(amp, at + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, at + decay * life);
      o.connect(g).connect(out);
      o.start(at);
      o.stop(at + decay * life + 0.05);
    });
  }

  private doum(at: number, gain: number) {
    const c = this.ctx;
    const o = c.createOscillator();
    o.frequency.setValueAtTime(96, at);
    o.frequency.exponentialRampToValueAtTime(46, at + 0.35);
    const g = c.createGain();
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(gain, at + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.9);
    o.connect(g).connect(this.sfxBus);
    const s = c.createGain();
    s.gain.value = 0.3;
    g.connect(s).connect(this.reverbIn);
    o.start(at);
    o.stop(at + 1);
    // skin
    const n = c.createBufferSource();
    n.buffer = this.noise;
    const lp = c.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 900;
    const ng = c.createGain();
    ng.gain.setValueAtTime(gain * 0.25, at);
    ng.gain.exponentialRampToValueAtTime(0.0001, at + 0.12);
    n.connect(lp).connect(ng).connect(this.sfxBus);
    n.start(at, Math.random());
    n.stop(at + 0.15);
  }

  private air(at: number, dur: number, from: number, to: number, gain: number) {
    const c = this.ctx;
    const n = c.createBufferSource();
    n.buffer = this.noise;
    n.loop = true;
    const bp = c.createBiquadFilter();
    bp.type = "bandpass";
    bp.Q.value = 1.4;
    bp.frequency.setValueAtTime(from, at);
    bp.frequency.exponentialRampToValueAtTime(to, at + dur * 0.6);
    bp.frequency.exponentialRampToValueAtTime(from * 2, at + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(gain, at + dur * 0.45);
    g.gain.linearRampToValueAtTime(0, at + dur);
    n.connect(bp).connect(g).connect(this.sfxBus);
    const s = c.createGain();
    s.gain.value = 0.6;
    g.connect(s).connect(this.reverbIn);
    n.start(at, Math.random());
    n.stop(at + dur + 0.05);
  }

  private swell(at: number, dur: number, gain: number) {
    const c = this.ctx;
    const g = c.createGain();
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(gain, at + dur * 0.4);
    g.gain.linearRampToValueAtTime(0, at + dur);
    const lp = c.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(300, at);
    lp.frequency.linearRampToValueAtTime(1400, at + dur * 0.5);
    lp.frequency.linearRampToValueAtTime(400, at + dur);
    lp.connect(g).connect(this.sfxBus);
    g.connect(this.reverbIn);
    [146.83, 220, 293.66, 369.99].forEach((f, i) => {
      const o = c.createOscillator();
      o.type = "sawtooth";
      o.frequency.value = f;
      o.detune.value = (i - 1.5) * 4;
      const v = c.createGain();
      v.gain.value = 0.25;
      o.connect(v).connect(lp);
      o.start(at);
      o.stop(at + dur + 0.1);
    });
  }

  private paper(at: number) {
    const c = this.ctx;
    const n = c.createBufferSource();
    n.buffer = this.noise;
    const hp = c.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 1400;
    const bp = c.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(2600, at);
    bp.frequency.linearRampToValueAtTime(4200, at + 0.3);
    bp.Q.value = 0.8;
    const g = c.createGain();
    g.gain.setValueAtTime(0, at);
    // a few soft crinkles rather than one hiss
    for (let i = 0; i < 5; i++) {
      const tt = at + i * 0.05 + Math.random() * 0.02;
      g.gain.linearRampToValueAtTime(0.05 + Math.random() * 0.04, tt + 0.01);
      g.gain.linearRampToValueAtTime(0.012, tt + 0.045);
    }
    g.gain.linearRampToValueAtTime(0, at + 0.4);
    n.connect(hp).connect(bp).connect(g).connect(this.sfxBus);
    n.start(at, Math.random());
    n.stop(at + 0.45);
  }

  /* ── buffers ─────────────────────────────────────────────────────────── */

  private noiseBuffer(seconds: number) {
    const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * seconds, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  private impulse(seconds: number, decay: number) {
    const sr = this.ctx.sampleRate;
    const len = Math.floor(sr * seconds);
    const buf = this.ctx.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  }
}
