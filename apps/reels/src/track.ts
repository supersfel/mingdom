import type { Word } from './voice.ts';

/** The voice for one reel: one clip per segment, placed on the reel's clock. */
export interface Track {
  clips: { key: string; file: string; start: number; end: number; words: Word[] }[];
  /** Seconds, including a short tail after the last word. */
  duration: number;
}

/** Where a segment sits on the reel's clock, or null if the script had no such segment. */
export const clipOf = (t: Track, key: string) => t.clips.find((c) => c.key === key) ?? null;
