import type { Script } from './script.ts';
import { segmentsOf, timeline, type Word } from './voice.ts';

/** The voice for one reel: one clip per segment, placed on the reel's clock. */
export interface Track {
  clips: { key: string; file: string; start: number; end: number; words: Word[] }[];
  /** Seconds, including a short tail after the last word. */
  duration: number;
}

/** Where a segment sits on the reel's clock, or null if the script had no such segment. */
export const clipOf = (t: Track, key: string) => t.clips.find((c) => c.key === key) ?? null;

const SYL = 7;

/** A made-up voice track (7 syllables a second) so a reel can be previewed before it is spoken. */
export function fakeTrack(s: Script): Track {
  const segs = segmentsOf(s).map((seg) => {
    let t = 0.1;
    const words = seg.text
      .split(/\s+/)
      .filter(Boolean)
      .map((text) => {
        const d = Math.max(0.18, text.replace(/[^0-9A-Za-z가-힣]/g, '').length / SYL);
        const w = { text, start: t, end: t + d };
        t += d + 0.05;
        return w;
      });
    return { key: seg.key, words, length: t + 0.2 };
  });
  const placed = timeline(
    segs.map((x) => x.length),
    0.12,
  );
  return {
    clips: segs.map((x, i) => ({ key: x.key, file: '', words: x.words, ...placed[i]! })),
    duration: (placed.at(-1)?.end ?? 0) + 0.8,
  };
}
