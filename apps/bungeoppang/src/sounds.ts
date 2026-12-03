import type { Cue } from './game/cues.ts';
import type { Hum, HumKind } from './feedback.ts';

let shared: AudioContext | null = null;
/** One audio engine for the effects and the background hum. */
function audio(): AudioContext | null {
  if (typeof AudioContext === 'undefined') return null;
  shared ??= new AudioContext();
  return shared;
}

function noiseBuffer(ctx: AudioContext, seconds: number, fade: boolean) {
  const frames = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(1, frames, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < frames; i++) {
    // Sizzle is not even hiss: little pops of fat crackle through it.
    const crackle = Math.random() < 0.0015 ? 3 : 1;
    data[i] = (Math.random() * 2 - 1) * crackle * (fade ? 1 - i / frames : 1);
  }
  return buffer;
}

/**
 * Looping background sounds: the sizzle under the closed lid (louder toward burning) and the
 * batter running from the kettle.
 */
export function makeHum(): Hum {
  const ctx = audio();
  if (!ctx) return { set() {} };
  const loops = new Map<HumKind, GainNode>();
  const build = (kind: HumKind) => {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(ctx, 2, false);
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    if (kind === 'sizzle') {
      filter.type = 'bandpass';
      filter.frequency.value = 4200;
      filter.Q.value = 0.6;
    } else {
      filter.type = 'lowpass';
      filter.frequency.value = 700;
    }
    const gain = ctx.createGain();
    gain.gain.value = 0;
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start();
    loops.set(kind, gain);
    return gain;
  };
  return {
    set(kind, strength) {
      const gain = loops.get(kind) ?? (strength > 0 ? build(kind) : null);
      if (!gain) return;
      if (ctx.state === 'suspended') void ctx.resume();
      const peak = kind === 'sizzle' ? 0.16 : 0.12;
      gain.gain.setTargetAtTime(Math.max(0, Math.min(1, strength)) * peak, ctx.currentTime, 0.08);
    },
  };
}

/**
 * Tiny synthesized sound effects (no audio files to download).
 * Must be created from a user gesture so the browser lets it play.
 */
export function makeSound(): (cue: Cue) => void {
  const ctx = audio();
  if (!ctx) return () => {};
  const out = ctx.createGain();
  out.gain.value = 0.25;
  out.connect(ctx.destination);

  const tone = (freq: number, at: number, dur: number, type: OscillatorType = 'sine') => {
    const t = ctx.currentTime + at;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(0.8, t + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(env).connect(out);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  };

  // White noise through a band-pass filter sounds like batter sizzling on iron.
  const sizzle = (dur: number, freq = 3200) => {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(ctx, dur, true);
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = freq;
    band.Q.value = 0.8;
    src.connect(band).connect(out);
    src.start();
  };
  /** A pitch that drops quickly: a soft plop. */
  const drop = (from: number, to: number, dur: number) => {
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(to, t + dur);
    env.gain.setValueAtTime(0.9, t);
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(env).connect(out);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  };

  const play: Record<Cue, () => void> = {
    close: () => sizzle(0.7),
    open: () => tone(660, 0, 0.15),
    perfect: () => {
      tone(880, 0, 0.18);
      tone(1320, 0.12, 0.5);
    },
    burnt: () => tone(150, 0, 0.3, 'sawtooth'),
    sale: () => {
      tone(988, 0, 0.08, 'square');
      tone(1319, 0.07, 0.25, 'square');
    },
    customer: () => tone(1046, 0, 0.2),
    pourGood: () => tone(784, 0, 0.09, 'triangle'),
    spill: () => {
      tone(523, 0, 0.08, 'triangle');
      tone(440, 0.09, 0.12, 'triangle');
    },
    sear: () => sizzle(0.55, 5200),
    plop: () => drop(220, 90, 0.12),
    pop: () => drop(700, 1100, 0.07),
    angry: () => {
      tone(220, 0, 0.16, 'sawtooth');
      tone(165, 0.15, 0.28, 'sawtooth');
    },
    goal: () => {
      tone(784, 0, 0.14);
      tone(988, 0.12, 0.14);
      tone(1175, 0.24, 0.14);
      tone(1568, 0.36, 0.5);
    },
  };

  return (cue) => {
    if (ctx.state === 'suspended') void ctx.resume();
    play[cue]();
  };
}
