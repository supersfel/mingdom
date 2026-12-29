import { describe, expect, it } from 'vitest';
import { BED_RATE, IN_PAUSES, levels, mixBed, readPcm, UNDER_VOICE, wavHeader } from './bed.ts';

/** `on` seconds of a voice-like tone, `off` seconds of silence, repeated; stereo. */
function speech(seconds: number, on: number, off: number): Int16Array {
  const pcm = new Int16Array(seconds * BED_RATE * 2);
  for (let i = 0; i < pcm.length / 2; i++) {
    const t = i / BED_RATE;
    const s = t % (on + off) < on ? Math.sin(2 * Math.PI * 200 * t) * 0.2 : 0;
    pcm[i * 2] = pcm[i * 2 + 1] = Math.round(s * 32767);
  }
  return pcm;
}

const loud = (a: Int16Array, from: number, to: number, minus?: Int16Array) => {
  let sum = 0;
  const [i0, i1] = [from * BED_RATE * 2, to * BED_RATE * 2];
  for (let i = i0; i < i1; i++) sum += ((a[i]! - (minus?.[i] ?? 0)) / 32768) ** 2;
  return 20 * Math.log10(Math.sqrt(sum / (i1 - i0)));
};

describe('mixBed (#1018)', () => {
  const voice = speech(40, 10, 10);
  const mixed = mixBed(voice.slice(), 2);
  const level = 20 * Math.log10(levels(voice, 2).voice);

  it('sits well under the voice and comes up a little in the pauses', () => {
    expect(loud(mixed, 22, 29, voice) - level).toBeGreaterThan(UNDER_VOICE - 4);
    expect(loud(mixed, 22, 29, voice) - level).toBeLessThan(UNDER_VOICE + 4);
    expect(loud(mixed, 12, 19) - level).toBeGreaterThan(IN_PAUSES - 4);
    expect(loud(mixed, 12, 19) - level).toBeLessThan(IN_PAUSES + 4);
  });

  it('starts and ends in silence, so a looping Short does not click', () => {
    expect(Math.abs(mixed[1]! - voice[1]!)).toBeLessThan(20);
    expect(Math.abs(mixed.at(-1)!)).toBeLessThan(20);
  });

  it('never clips a loud voice into a wrap-around', () => {
    const max = new Int16Array(BED_RATE * 4).fill(32767);
    expect(Math.min(...mixBed(max, 2).subarray(0, 1000))).toBeGreaterThan(30_000);
  });

  it('leaves a silent file alone', () => {
    expect(mixBed(new Int16Array(9600), 2).every((x) => x === 0)).toBe(true);
  });
});

describe('WAV round trip', () => {
  it('reads back what it wrote, past chunks ffmpeg adds', () => {
    const pcm = Int16Array.from([1, -2, 300, -400]);
    const head = wavHeader(8, 2);
    const list = Uint8Array.from([76, 73, 83, 84, 2, 0, 0, 0, 0, 0]);
    const wav = Uint8Array.from([
      ...head.subarray(0, 36),
      ...list,
      ...head.subarray(36),
      ...new Uint8Array(pcm.buffer),
    ]);
    expect([...readPcm(wav)]).toEqual([...pcm]);
  });
});
