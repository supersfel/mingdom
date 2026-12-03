import type { Cue } from './game/cues.ts';

/**
 * Tiny synthesized sound effects (no audio files to download).
 * Must be created from a user gesture so the browser lets it play.
 */
export function makeSound(): (cue: Cue) => void {
  if (typeof AudioContext === 'undefined') return () => {};
  const ctx = new AudioContext();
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
  const sizzle = (dur: number) => {
    const frames = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, frames, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frames; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 3200;
    band.Q.value = 0.8;
    src.connect(band).connect(out);
    src.start();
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
  };

  return (cue) => {
    if (ctx.state === 'suspended') void ctx.resume();
    play[cue]();
  };
}
