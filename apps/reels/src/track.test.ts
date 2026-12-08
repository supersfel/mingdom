import { describe, expect, it } from 'vitest';
import { estimateSeconds, SAMPLES } from './script.ts';
import { clipOf, fakeTrack } from './track.ts';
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
