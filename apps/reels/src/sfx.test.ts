import { describe, expect, it } from 'vitest';
import { SFX, SFX_FILES, sfxCues, toneWav } from './sfx.ts';
import type { Track } from './track.ts';

const view = (b: Uint8Array) => new DataView(b.buffer, b.byteOffset, b.byteLength);
const samples = (b: Uint8Array) =>
  Array.from({ length: (b.length - 44) / 2 }, (_, i) => view(b).getInt16(44 + i * 2, true));

describe('sound effects we make ourselves (#264: no licence to worry about)', () => {
  it('writes a mono 16-bit WAV of the asked length', () => {
    const w = toneWav({ from: 900, to: 500, ms: 80, volume: 0.5 });
    expect(new TextDecoder().decode(w.slice(0, 4))).toBe('RIFF');
    expect(new TextDecoder().decode(w.slice(8, 12))).toBe('WAVE');
    expect(view(w).getUint16(22, true)).toBe(1); // mono
    expect(view(w).getUint32(24, true)).toBe(44100);
    expect(w.length).toBe(44 + Math.round(44100 * 0.08) * 2);
  });

  it('stays under its volume and fades in and out (no clicks)', () => {
    const s = samples(toneWav({ from: 900, to: 500, ms: 80, volume: 0.5 }));
    expect(Math.max(...s.map(Math.abs))).toBeLessThanOrEqual(0.5 * 32767);
    expect(Math.abs(s[0]!)).toBeLessThan(200);
    expect(Math.abs(s.at(-1)!)).toBeLessThan(200);
  });

  it('every effect is short and quiet under the voice', () => {
    for (const fx of Object.values(SFX)) {
      expect(fx.ms).toBeLessThanOrEqual(120);
      expect(fx.volume).toBeLessThanOrEqual(0.6);
    }
    expect(Object.keys(SFX_FILES).sort()).toEqual(Object.keys(SFX).sort());
  });

  it('pops when a story line appears, ticks for each comment, nothing on the hook', () => {
    const clip = (key: string, start: number) => ({
      key,
      file: `${key}.mp3`,
      start,
      end: start + 1,
      words: [],
    });
    const track: Track = {
      clips: [clip('hook', 0), clip('line0', 1.2), clip('reaction0', 3), clip('outro', 5)],
      duration: 6,
    };
    expect(sfxCues(track)).toEqual([
      { at: 1.2, kind: 'pop' },
      { at: 3, kind: 'tick' },
      { at: 5, kind: 'pop' },
    ]);
  });

  it('stays silent for a preview with no real voice', () => {
    const track: Track = {
      clips: [{ key: 'line0', file: '', start: 1, end: 2, words: [] }],
      duration: 3,
    };
    expect(sfxCues(track)).toEqual([]);
  });
});
