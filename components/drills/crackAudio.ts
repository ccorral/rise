'use client';

// The sounds of the Hear first crack drill, made in code with the Web Audio API: a low drum
// rumble, and each pop a few milliseconds of filtered noise. Used by that drill only.

import { popTimes } from '@/lib/drills/crack';

type Session = { stop: () => void };

let shared: CrackAudio | null = null;

export class CrackAudio {
  readonly ctx: BaseAudioContext;
  private master: GainNode;
  private white: AudioBuffer;
  private brown: AudioBuffer;

  // Browsers only allow sound to start from a tap, so call this from a click handler.
  static get(): CrackAudio | null {
    if (typeof window === 'undefined' || !('AudioContext' in window)) return null;
    // On iPhone, ask for media playback so the ring/silent switch doesn't mute the drill.
    const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
    if (session) session.type = 'playback';
    shared ??= new CrackAudio(new AudioContext());
    if (shared.ctx.state === 'suspended') void (shared.ctx as AudioContext).resume();
    return shared;
  }

  // Any audio context: a live one in the app, or an offline one to render the sound to a file.
  constructor(ctx: BaseAudioContext) {
    this.ctx = ctx;
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.9;
    this.master.connect(this.ctx.destination);
    const length = this.ctx.sampleRate * 2;
    this.white = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    this.brown = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const w = this.white.getChannelData(0), b = this.brown.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      w[i] = Math.random() * 2 - 1;
      last = (last + 0.02 * w[i]) / 1.02; // brown noise: a deep, even rumble
      b[i] = last * 3.5;
    }
  }

  get now() { return this.ctx.currentTime; }

  // The drum turning: a low rumble that swells once a second or so. Returns its own output,
  // so a session can fade and stop it.
  private drum(out: AudioNode, at: number) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.brown;
    src.loop = true;
    const low = this.ctx.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.value = 260;
    const gain = this.ctx.createGain();
    gain.gain.value = 0.35;
    const wobble = this.ctx.createOscillator();
    wobble.frequency.value = 0.9;
    const depth = this.ctx.createGain();
    depth.gain.value = 0.08;
    wobble.connect(depth).connect(gain.gain);
    src.connect(low).connect(gain).connect(out);
    src.start(at);
    wobble.start(at);
    return () => { src.stop(); wobble.stop(); };
  }

  // One pop: a sharp click on top of a short, hollow crack, placed a little left or right.
  private pop(out: AudioNode, at: number) {
    const loud = 0.35 + Math.random() * 0.65;
    const pan = this.ctx.createStereoPanner();
    pan.pan.value = Math.random() * 1.2 - 0.6;
    pan.connect(out);
    const layer = (type: BiquadFilterType, freq: number, q: number, peak: number, decay: number) => {
      const src = this.ctx.createBufferSource();
      src.buffer = this.white;
      const filter = this.ctx.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = freq;
      filter.Q.value = q;
      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0, at);
      env.gain.linearRampToValueAtTime(peak * loud, at + 0.001);
      env.gain.exponentialRampToValueAtTime(0.0001, at + decay);
      src.connect(filter).connect(env).connect(pan);
      src.start(at, Math.random() * 1.5, decay + 0.01);
    };
    layer('bandpass', 1300 + Math.random() * 2200, 1 + Math.random() * 2, 1.6, 0.018 + Math.random() * 0.02);
    layer('highpass', 4500, 0.7, 0.9, 0.004);
  }

  // Play the drum, with first-crack pops from `from` to `to` seconds after crack starts, where
  // crack starts at audio time `crackAt`. `onPop` is called (on the main thread) as each pop
  // plays, for the on-screen captions.
  play({ crackAt, from, to, batch, onPop }: { crackAt: number; from: number; to: number; batch: number; onPop?: () => void }): Session {
    const out = this.ctx.createGain();
    out.connect(this.master);
    const start = this.now;
    const stopDrum = this.drum(out, start);
    const timers: number[] = [];
    for (const t of popTimes(from, to, batch)) {
      const at = crackAt + t;
      if (at < start) continue;
      this.pop(out, at);
      if (onPop) timers.push(window.setTimeout(onPop, (at - this.now) * 1000));
    }
    let stopped = false;
    return {
      stop: () => {
        if (stopped) return;
        stopped = true;
        timers.forEach((id) => clearTimeout(id));
        out.gain.setTargetAtTime(0, this.now, 0.08); // a quick fade, not a click
        window.setTimeout(() => { stopDrum(); out.disconnect(); }, 400);
      },
    };
  }
}
