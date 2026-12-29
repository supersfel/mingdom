import { describe, expect, it } from 'vitest';
import { padWav } from './sim-music.ts';

describe('padWav', () => {
  const wav = padWav(10);
  const v = new DataView(wav.buffer);
  const n = (wav.length - 44) / 2;
  const samples = Array.from({ length: n }, (_, i) => v.getInt16(44 + i * 2, true) / 32767);

  it('is a 10 s mono WAV', () => {
    expect(String.fromCharCode(...wav.slice(0, 4))).toBe('RIFF');
    expect(n).toBe(22050 * 10);
  });

  it('is audible under the screen but never clips', () => {
    const peak = samples.reduce((a, x) => Math.max(a, Math.abs(x)), 0);
    const rms = Math.sqrt(samples.reduce((a, x) => a + x * x, 0) / n);
    expect(peak).toBeLessThan(0.95);
    expect(rms).toBeGreaterThan(0.05);
    expect(rms).toBeLessThan(0.3);
  });
});
