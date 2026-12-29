import { describe, expect, it } from 'vitest';
import { CEILING, loudness, louden, TARGET } from './loudness.ts';

const RATE = 48_000;
const tone = (seconds: number, amp: (t: number) => number, hz = 997) => {
  const pcm = new Int16Array(seconds * RATE * 2);
  for (let i = 0; i < pcm.length / 2; i++) {
    const t = i / RATE;
    pcm[i * 2] = pcm[i * 2 + 1] = Math.round(Math.sin(2 * Math.PI * hz * t) * amp(t) * 32767);
  }
  return pcm;
};
const peak = (a: Int16Array) =>
  20 * Math.log10(a.reduce((m, x) => Math.max(m, Math.abs(x)), 0) / 32768);

describe('loudness (ITU-R BS.1770)', () => {
  it('reads the reference tone: 0 dBFS at 997 Hz in both channels is 0 LUFS', () => {
    expect(
      loudness(
        tone(5, () => 0.1),
        2,
      ),
    ).toBeCloseTo(-20, 1);
  });
  it('skips the pauses, as YouTube does', () => {
    expect(
      loudness(
        tone(20, (t) => (t % 10 < 5 ? 0.1 : 0)),
        2,
      ),
    ).toBeCloseTo(-20, 0);
  });
  it('is -Infinity for silence', () => {
    expect(loudness(new Int16Array(RATE * 4), 2)).toBe(-Infinity);
  });
});

describe('louden (#1041)', () => {
  it('brings a quiet video up to the target', () => {
    expect(
      loudness(
        louden(
          tone(5, () => 0.1),
          2,
        ),
        2,
      ),
    ).toBeCloseTo(TARGET, 1);
  });
  it('holds a short burst under the ceiling and leaves the rest at the target', () => {
    const out = louden(
      tone(20, (t) => (t < 0.1 ? 0.95 : 0.1)),
      2,
    );
    expect(peak(out)).toBeLessThanOrEqual(CEILING + 0.01);
    expect(loudness(out, 2)).toBeGreaterThan(TARGET - 0.5);
    expect(loudness(out, 2)).toBeLessThan(TARGET + 0.5);
  });
  it('turns the volume down smoothly around a burst, without a step', () => {
    const out = louden(
      tone(4, (t) => (t > 2 && t < 2.05 ? 0.95 : 0.1), 50),
      2,
    );
    let step = 0;
    for (let i = 2; i < out.length; i += 2)
      if (Math.abs(i / 2 / RATE - 2) > 0.002 && Math.abs(i / 2 / RATE - 2.05) > 0.002)
        step = Math.max(step, Math.abs(out[i]! - out[i - 2]!));
    expect(step).toBeLessThan(400);
  });
  it('leaves a video that is already loud enough, or silent, alone', () => {
    const loud = tone(5, () => 0.25);
    expect([...louden(loud.slice(), 2).subarray(0, 500)]).toEqual([...loud.subarray(0, 500)]);
    expect(louden(new Int16Array(RATE * 2), 2).every((x) => x === 0)).toBe(true);
  });
});
