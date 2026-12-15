import { describe, expect, it } from 'vitest';
import { estimateSeconds, SAMPLES } from './script.ts';
import { clipOf, fakeTrack, thumbAt, type Track } from './track.ts';
import { segmentsOf } from './voice.ts';

describe('fakeTrack (previews without a voice)', () => {
  it('has one clip per segment, in order, with words spread over each clip', () => {
    for (const s of Object.values(SAMPLES)) {
      const t = fakeTrack(s);
      expect(t.clips.map((c) => c.key)).toEqual(segmentsOf(s).map((x) => x.key));
      for (let i = 1; i < t.clips.length; i++)
        expect(t.clips[i]!.start).toBeGreaterThanOrEqual(t.clips[i - 1]!.end);
      for (const c of t.clips) {
        expect(c.words.length).toBeGreaterThan(0);
        expect(c.words.at(-1)!.end).toBeLessThanOrEqual(c.end - c.start + 1e-9);
      }
    }
  });
  it('lasts about as long as the script estimate', () => {
    const t = fakeTrack(SAMPLES.card);
    expect(Math.abs(t.duration - estimateSeconds(SAMPLES.card))).toBeLessThan(8);
    expect(clipOf(t, 'outro')).not.toBeNull();
    expect(clipOf(t, 'nope')).toBeNull();
  });
});

describe('thumbAt (cover frame, #506)', () => {
  const withHook = (end: number): Track => ({
    clips: [
      { key: 'hook', file: '', start: 0, end, words: [] },
      { key: 'post', file: '', start: end, end: end + 3, words: [] },
    ],
    duration: end + 3.3,
  });

  it('stays inside the hook when the hook is short, so the panel never covers the hook text', () => {
    // 2026-12-15 "요즘 애들은 모르는 사라진 것": the hook ended before the old fixed 1.5 s.
    for (const end of [0.7, 1.0, 1.3, 1.5]) {
      const at = thumbAt(withHook(end));
      expect(at).toBeLessThan(end - 0.05);
      expect(at).toBeGreaterThan(0);
    }
  });

  it('keeps 1.5 s for long hooks (the hook has fully popped in by then)', () => {
    expect(thumbAt(withHook(2.4))).toBe(1.5);
  });

  it('waits for the hook pop when the hook allows it', () => {
    expect(thumbAt(withHook(1.0))).toBeGreaterThanOrEqual(0.6);
  });

  it('falls back to 1.5 s without a hook clip', () => {
    expect(thumbAt({ clips: [], duration: 10 })).toBe(1.5);
  });

  it('works on every sample track', () => {
    for (const s of Object.values(SAMPLES)) {
      const t = fakeTrack(s);
      expect(thumbAt(t)).toBeLessThan(clipOf(t, 'hook')!.end);
    }
  });
});
