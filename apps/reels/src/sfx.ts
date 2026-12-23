import type { Track } from './track.ts';

/**
 * Tiny sound effects, synthesised here so there is no licence to track (#264).
 * Popular comment-thread shorts give every new line a soft "pop" and every comment a "tick";
 * without them our reels felt flat. Each effect is a short pitch sweep with a fade in/out.
 */
export interface Tone {
  /** Start and end pitch, Hz. */
  from: number;
  to: number;
  ms: number;
  /** Peak, 0..1 of full scale. */
  volume: number;
}

export const SFX = {
  pop: { from: 820, to: 420, ms: 70, volume: 0.45 },
  tick: { from: 1900, to: 1500, ms: 35, volume: 0.3 },
} as const satisfies Record<string, Tone>;
export type SfxKind = keyof typeof SFX;
export const SFX_FILES: Record<SfxKind, string> = { pop: 'sfx-pop.wav', tick: 'sfx-tick.wav' };

const RATE = 44100;

/** Mono 16-bit PCM WAV of one sweep. */
export function toneWav({ from, to, ms, volume }: Tone): Uint8Array {
  const n = Math.round((RATE * ms) / 1000);
  const out = new Uint8Array(44 + n * 2);
  const v = new DataView(out.buffer);
  const text = (at: number, s: string) =>
    [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF');
  v.setUint32(4, 36 + n * 2, true);
  text(8, 'WAVE');
  text(12, 'fmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); // PCM
  v.setUint16(22, 1, true); // mono
  v.setUint32(24, RATE, true);
  v.setUint32(28, RATE * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  text(36, 'data');
  v.setUint32(40, n * 2, true);
  let phase = 0;
  const attack = Math.max(1, Math.round(n * 0.08));
  for (let i = 0; i < n; i++) {
    const t = i / n;
    phase += (2 * Math.PI * (from + (to - from) * t)) / RATE;
    // Quick rise, then an exponential-ish fall to exactly zero at the end.
    const env = i < attack ? i / attack : (1 - t) ** 2;
    v.setInt16(44 + i * 2, Math.round(Math.sin(phase) * env * volume * 32767), true);
  }
  return out;
}

/** When each effect plays: a pop as each story line (or the ending) appears, a tick per comment. */
export function sfxCues(track: Track, format = ''): { at: number; kind: SfxKind }[] {
  // Pops under a true story sound like a joke (#749).
  if (format === 'life') return [];
  return track.clips
    .filter((c, i) => i > 0 && c.file)
    .map((c) => ({ at: c.start, kind: c.key.startsWith('reaction') ? 'tick' : 'pop' }));
}
