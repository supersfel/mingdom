import { SYLLABLES_PER_SECOND, type Script } from './script.ts';
import { PACE } from './theme.ts';
import { segmentsOf, timeline, type Word } from './voice.ts';

/** The voice for one reel: one clip per segment, placed on the reel's clock. */
export interface Track {
  clips: { key: string; file: string; start: number; end: number; words: Word[] }[];
  /** Seconds, including a short tail after the last word. */
  duration: number;
}

/** Where a segment sits on the reel's clock, or null if the script had no such segment. */
export const clipOf = (t: Track, key: string) => t.clips.find((c) => c.key === key) ?? null;

/** A made-up voice track (the script estimate's speed) so a reel can be previewed before it is spoken. */
export function fakeTrack(s: Script): Track {
  const segs = segmentsOf(s).map((seg) => {
    let t = 0.1;
    const words = seg.text
      .split(/\s+/)
      .filter(Boolean)
      .map((text) => {
        const d = Math.max(
          0.18,
          text.replace(/[^0-9A-Za-z가-힣]/g, '').length / SYLLABLES_PER_SECOND,
        );
        const w = { text, start: t, end: t + d };
        t += d + 0.05;
        return w;
      });
    return { key: seg.key, words, length: t + PACE.tail };
  });
  const placed = timeline(
    segs.map((x) => x.length),
    PACE.gap,
  );
  return {
    clips: segs.map((x, i) => ({ key: x.key, file: '', words: x.words, ...placed[i]! })),
    duration: (placed.at(-1)?.end ?? 0) + PACE.end,
  };
}

/** Default cover time, seconds: the hook has popped in and the first photo is up. */
const THUMB_AT = 1.5;

/**
 * When to grab the cover frame (thumb.jpg): while the big hook is still alone on screen (#506).
 * A fixed 1.5 s fell after short hooks once the voice got faster (#504), so the post panel was
 * sliding over the hook text. Stay a little before the hook's end; keep 1.5 s for long hooks.
 */
export function thumbAt(t: Track): number {
  const hook = clipOf(t, 'hook');
  if (!hook) return THUMB_AT;
  return Math.max(0.1, Math.min(THUMB_AT, hook.end - 0.12));
}
