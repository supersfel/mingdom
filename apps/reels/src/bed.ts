/**
 * Quiet background music under spoken reels and long-form (#1018). The user, 2026-12-29: "tts도
 * 브금도 없고 너무 지루하고 사람이 듣기에 피로해". Synthesised here, so there is no licence to track.
 *
 * It is mixed into the finished file, so videos already rendered get it without a new render. The
 * voice is never touched: the bed sits a fixed distance below it and steps back while it speaks.
 */
export const BED_RATE = 48_000;
/** Bed level against the voice's own loudness, in dB: while it speaks, and in the pauses. */
export const UNDER_VOICE = -21;
export const IN_PAUSES = -15;

const CHORD_SECONDS = 5;
/** Low, open and unhurried: Am F C G Dm Am F G. Four voices each, in Hz. */
const CHORDS = [
  [110, 164.81, 220, 261.63],
  [87.31, 174.61, 220, 261.63],
  [130.81, 164.81, 196, 261.63],
  [98, 146.83, 196, 246.94],
  [146.83, 174.61, 220, 293.66],
  [110, 164.81, 220, 329.63],
  [87.31, 130.81, 174.61, 220],
  [98, 146.83, 246.94, 293.66],
] as const;
/** Which chord voice each soft note plays; -1 rests. One note every CHORD_SECONDS / 4. */
const NOTES = [2, 3, -1, 1, 3, -1, 2, -1];
const CYCLE = CHORD_SECONDS * CHORDS.length;
const FADE_IN = 1.5;
const FADE_OUT = 2.5;

const TAU = 2 * Math.PI;

function chordAt(index: number, t: number, since: number): number {
  // Swells over the last chord's tail, so there is no gap and no click between chords.
  const level = Math.min(1, since / 1.6) * Math.min(1, (CHORD_SECONDS + 1.6 - since) / 1.6);
  if (level <= 0) return 0;
  let s = 0;
  for (const f of CHORDS[index % CHORDS.length]!)
    s += Math.sin(TAU * f * t) + 0.6 * Math.sin(TAU * f * 1.003 * t);
  return s * level * 0.12;
}

/** The music itself at second t, roughly -1..1. Every other cycle drops the notes, to rest the ear. */
export function bedSample(t: number): number {
  const c = Math.floor(t / CHORD_SECONDS);
  const since = t - c * CHORD_SECONDS;
  let s = chordAt(c, t, since);
  if (c > 0 && since < 1.6) s += chordAt(c - 1, t, since + CHORD_SECONDS);
  if (Math.floor(t / CYCLE) % 2 === 0) {
    const step = CHORD_SECONDS / 4;
    const n = Math.floor(t / step);
    const voice = NOTES[n % NOTES.length]!;
    if (voice >= 0) {
      const x = t - n * step;
      const f = CHORDS[Math.floor(n / 4) % CHORDS.length]![voice]! * 2;
      const ring = Math.min(1, x / 0.012) * Math.exp(-x * 3.2) * Math.min(1, (step - x) / 0.05);
      s += (Math.sin(TAU * f * x) + 0.25 * Math.sin(TAU * f * 2 * x)) * ring * 0.4;
    }
  }
  return s;
}

const BLOCK = 0.02;
const db = (x: number) => 10 ** (x / 20);
const rms = (sum: number, n: number) => Math.sqrt(sum / Math.max(1, n));

export interface Level {
  /** Loudness of each BLOCK, 0..1. */
  blocks: Float32Array;
  /** Loudness while it speaks. */
  voice: number;
  /** Blocks quieter than this are pauses. */
  floor: number;
}

/** Interleaved 16-bit samples → how loud the voice is, block by block. */
export function levels(pcm: Int16Array, channels: number, rate = BED_RATE): Level {
  const size = Math.round(BLOCK * rate) * channels;
  const blocks = new Float32Array(Math.ceil(pcm.length / size));
  let peak = 0;
  for (let b = 0; b < blocks.length; b++) {
    const end = Math.min(pcm.length, (b + 1) * size);
    let sum = 0;
    for (let i = b * size; i < end; i++) sum += (pcm[i]! / 32768) ** 2;
    blocks[b] = rms(sum, end - b * size);
    peak = Math.max(peak, blocks[b]!);
  }
  const floor = peak * db(-30);
  let sum = 0;
  let n = 0;
  for (const x of blocks)
    if (x > floor) {
      sum += x * x;
      n++;
    }
  return { blocks, voice: n ? rms(sum, n) : 0, floor };
}

/** Adds the bed in place. Silent input is left alone: there is no voice to sit under. */
export function mixBed(pcm: Int16Array, channels: number, rate = BED_RATE): Int16Array {
  const { blocks, voice, floor } = levels(pcm, channels, rate);
  if (!voice) return pcm;
  const total = Math.floor(pcm.length / channels);
  const seconds = total / rate;
  // The music's own loudness over one full round, so the distance to the voice is exact.
  let sum = 0;
  for (let i = 0; i < 40_000; i++) sum += bedSample((i / 40_000) * CYCLE) ** 2;
  const unit = voice / rms(sum, 40_000);
  const size = Math.round(BLOCK * rate);
  // Every second sample is computed and the one between averaged: nothing here is above 2 kHz.
  let gain = db(IN_PAUSES);
  let next = bedSample(0);
  for (let i = 0; i < total; i += 2) {
    const speaking = blocks[Math.floor(i / size)]! > floor;
    const goal = db(speaking ? UNDER_VOICE : IN_PAUSES);
    // Steps back within ~0.15 s, returns over ~0.8 s: no pumping between words.
    gain += (goal - gain) * (2 / rate / (goal < gain ? 0.15 : 0.8));
    const t = i / rate;
    const edge = Math.min(1, t / FADE_IN, (seconds - t) / FADE_OUT);
    const now = next;
    next = bedSample((i + 2) / rate);
    for (const [k, s] of [
      [i, now],
      [i + 1, (now + next) / 2],
    ] as const) {
      if (k >= total) break;
      const add = s * unit * gain * edge * 32768;
      for (let c = 0; c < channels; c++) {
        const at = k * channels + c;
        pcm[at] = Math.max(-32768, Math.min(32767, Math.round(pcm[at]! + add)));
      }
    }
  }
  return pcm;
}

/** The samples of a 16-bit WAV, whatever chunks ffmpeg wrote before them. */
export function readPcm(wav: Uint8Array): Int16Array {
  const v = new DataView(wav.buffer, wav.byteOffset, wav.byteLength);
  let at = 12;
  while (at + 8 <= wav.length) {
    const id = String.fromCharCode(...wav.subarray(at, at + 4));
    const size = v.getUint32(at + 4, true);
    if (id === 'data') {
      const end = Math.min(wav.length, at + 8 + size);
      return new Int16Array(wav.slice(at + 8, end - ((end - at) % 2)).buffer);
    }
    at += 8 + size + (size % 2);
  }
  throw new Error('WAV에서 소리를 못 찾았어요');
}

export function wavHeader(bytes: number, channels: number, rate = BED_RATE): Uint8Array {
  const out = new Uint8Array(44);
  const v = new DataView(out.buffer);
  const text = (at: number, s: string) =>
    [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF');
  v.setUint32(4, 36 + bytes, true);
  text(8, 'WAVEfmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, channels, true);
  v.setUint32(24, rate, true);
  v.setUint32(28, rate * channels * 2, true);
  v.setUint16(32, channels * 2, true);
  v.setUint16(34, 16, true);
  text(36, 'data');
  v.setUint32(40, bytes, true);
  return out;
}
