/**
 * Background music for sim Shorts (#1017), synthesised here so there is no licence to track.
 * Four calm chords (C · Am · F · G, 4 s each): a quiet pad, a plucked arpeggio in eighth notes
 * (96 BPM, piano-like decay) and a soft bass on each bar. Mono 22 kHz.
 * The user found voice-only reels tiring (2026-12-29); this keeps the ear gently busy.
 */
const RATE = 22050;
const CHORDS = [
  [261.63, 329.63, 392.0, 493.88],
  [220.0, 261.63, 329.63, 392.0],
  [174.61, 220.0, 261.63, 329.63],
  [196.0, 246.94, 293.66, 392.0],
];
const CHORD_SECONDS = 4;
const EIGHTH = 60 / 96 / 2;
const ARP = [0, 1, 2, 3, 2, 1, 2, 3];

export function padWav(seconds: number, volume = 0.5): Uint8Array {
  const n = Math.round(RATE * seconds);
  const out = new Uint8Array(44 + n * 2);
  const v = new DataView(out.buffer);
  const text = (at: number, s: string) =>
    [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF');
  v.setUint32(4, 36 + n * 2, true);
  text(8, 'WAVE');
  text(12, 'fmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, RATE, true);
  v.setUint32(28, RATE * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  text(36, 'data');
  v.setUint32(40, n * 2, true);
  const fadeIn = RATE * 1.5;
  const fadeOut = RATE * 2;
  for (let i = 0; i < n; i++) {
    const t = i / RATE;
    const c = Math.floor(t / CHORD_SECONDS);
    const inChord = (t % CHORD_SECONDS) / CHORD_SECONDS;
    // Each chord swells in and out, overlapping a little with the next one.
    const swell = Math.sin(Math.PI * Math.min(1, inChord * 1.1)) ** 0.8;
    const chord = CHORDS[c % CHORDS.length]!;
    let s = 0;
    chord.forEach((f, k) => {
      s += Math.sin(2 * Math.PI * f * t) * (k === 0 ? 0.35 : 0.22) * swell;
    });
    // Arpeggio: up through the chord an octave higher, one note per eighth.
    const step = Math.floor(t / EIGHTH);
    const since = t - step * EIGHTH;
    const note = chord[ARP[step % ARP.length]!]! * 2;
    const pluck = Math.exp(-since * 5.5);
    s +=
      (Math.sin(2 * Math.PI * note * since) + 0.3 * Math.sin(4 * Math.PI * note * since)) *
      pluck *
      0.9;
    // Bass on each half bar.
    const half = t % (CHORD_SECONDS / 2);
    s += Math.sin(2 * Math.PI * (chord[0]! / 2) * t) * Math.exp(-half * 1.6) * 0.8;
    const edge = Math.min(1, i / fadeIn, (n - i) / fadeOut);
    const sample = (s / 2.2) * edge * volume;
    v.setInt16(44 + i * 2, Math.round(Math.max(-1, Math.min(1, sample)) * 32767), true);
  }
  return out;
}
