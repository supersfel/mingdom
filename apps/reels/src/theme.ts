/**
 * How fast a reel moves and how it looks (#296: "too slow", "every video looks the same").
 * The look is picked from the reel's title, so each reel differs but a re-render is identical.
 */

export const PACE = {
  /** Voice speed (Edge TTS rate). */
  rate: '+28%',
  /** Breath between beats, seconds. */
  gap: 0.04,
  /** Silence kept after a beat's last word, seconds. */
  tail: 0.12,
  /** Hold after the last beat, seconds. */
  end: 0.5,
  /** Longest a picture stays without a punch-in or cut, seconds. */
  maxStill: 2,
} as const;

export type Layout = 'classic' | 'full' | 'split';
export type CaptionStyle = 'plain' | 'box' | 'tilt';
export type Entry = 'pop' | 'slide' | 'zoom';

export interface Theme {
  /** Highlight color: marked words, pills, boxes (dark text sits on it). */
  accent: string;
  /** Frame background behind photos and text. */
  background: string;
  layout: Layout;
  caption: CaptionStyle;
  entry: Entry;
}

export const THEMES = {
  accents: ['#ffe14d', '#5cf2b5', '#ff8fc4', '#7fd8ff', '#ffb15c', '#c9a6ff'],
  backgrounds: ['#000000', '#0b1726', '#1a0e1d', '#0d1c15', '#1c1309'],
  layouts: ['classic', 'full', 'split'] as Layout[],
  captions: ['plain', 'box', 'tilt'] as CaptionStyle[],
  entries: ['pop', 'slide', 'zoom'] as Entry[],
} as const;

/** FNV-1a: a small, stable string hash. */
function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function pickTheme(seed: string): Theme {
  const h = hash(seed);
  // Different digits of the hash for each choice, so they do not move together.
  const at = <T>(list: readonly T[], shift: number) =>
    list[Math.floor(h / 7 ** shift) % list.length]!;
  return {
    accent: at(THEMES.accents, 0),
    background: at(THEMES.backgrounds, 1),
    layout: at(THEMES.layouts, 2),
    caption: at(THEMES.captions, 3),
    entry: at(THEMES.entries, 4),
  };
}

/** How hard the picture punches in now: a quick 0.3 s bump at each beat and every PACE.maxStill seconds. */
export function punch(now: number, beats: number[]): { bump: number; side: number } {
  const last = beats.filter((b) => b <= now).at(-1);
  if (last === undefined) return { bump: 0, side: 0 };
  const k = Math.floor((now - last) / PACE.maxStill);
  const since = now - last - k * PACE.maxStill;
  const n = beats.indexOf(last) + k;
  return { bump: 0.07 * Math.max(0, 1 - since / 0.3), side: n % 2 ? 1 : -1 };
}
