/**
 * How fast a reel moves and how it looks.
 * #296: "too slow", "every video looks the same".
 * #300: "no fixed templates, always a little different; only the overall feel stays the same".
 *
 * So there are no presets: every number is drawn from a range around one feel
 * (dark background, heavy type, one bright accent, quick cuts), per reel and again per beat.
 * Everything is seeded by the reel's title, so a re-render is identical.
 */

export const PACE = {
  /** Voice speed (Edge TTS rate). #315, #504, #671 "속도감 좀 더". */
  rate: '+70%',
  /** Comments go by faster still, like thumbing through a thread (#315). */
  commentRate: '+82%',
  /** Breath between beats, seconds: none, the next beat starts right away. */
  gap: 0,
  /** Silence kept after a beat's last word, seconds. */
  tail: 0.02,
  /** Hold after the last beat, seconds. */
  end: 0.2,
  /** Longest a picture stays without a punch-in or cut, seconds. */
  maxStill: 0.9,
} as const;

/** Voice speed for one beat: comments faster than the story. */
export const rateFor = (key: string, format = '') => {
  const pace = paceOf(format);
  return key.startsWith('reaction') ? pace.commentRate : pace.rate;
};

/** How a format is read: by whom, how fast, and how long the pause after each line is. */
export interface Pace {
  voice: 'female' | 'male';
  rate: string;
  commentRate: string;
  tail: number;
  /** Syllables a second in a finished reel, pauses included. */
  syllables: number;
}
const FAST: Pace = {
  voice: 'female',
  rate: PACE.rate,
  commentRate: PACE.commentRate,
  tail: PACE.tail,
  syllables: 8,
};
/** A true story is told, not rattled off (#749): a calm voice with room after each line. */
const CALM: Pace = { voice: 'male', rate: '+18%', commentRate: '+18%', tail: 0.22, syllables: 5.6 };
export const paceOf = (format: string): Pace => (format === 'life' ? CALM : FAST);

export type CaptionStyle = 'plain' | 'box' | 'tilt' | 'under';
export type Entry = 'pop' | 'slide' | 'zoom' | 'drop' | 'swing';

/** The whole reel's look: continuous values, not a pick from a list. */
export interface Theme {
  /** Highlight color: marked words, pills, boxes (dark text sits on it). */
  accent: string;
  /** Frame background behind photos and text. */
  background: string;
  /** The photo fills the screen and text sits on it (about one reel in three). */
  full: boolean;
  photoTop: number;
  photoHeight: number;
  titleSize: number;
  titleAlign: 'center' | 'left';
  /** Degrees; small. */
  titleTilt: number;
  captionTop: number;
  /** Where one-or-two-word story captions sit. */
  storyCaptionTop: number;
  /** Base darkening of the photo. */
  dim: number;
  /** The caption style this reel leans to (most beats use it, some do not). */
  caption: CaptionStyle;
  /** Seed for per-beat choices. */
  seed: number;
  /** The thread capture looks like a light or a dark app (#313). */
  panel: 'light' | 'dark';
}

/** How one beat arrives: varies inside a reel too. */
export interface BeatLook {
  entry: Entry;
  caption: CaptionStyle;
  /** Degrees the caption leans. */
  tilt: number;
  /** -1 or 1: which side things come from. */
  side: number;
  /** How hard the picture punches in at this beat. */
  punch: number;
}

/** FNV-1a: a small, stable string hash. */
export function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** A tiny seeded generator (mulberry32): the same seed gives the same numbers. */
export function rng(seed: number) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    range: (lo: number, hi: number) => lo + (hi - lo) * next(),
    pick: <T>(list: readonly T[]) => list[Math.floor(next() * list.length)]!,
  };
}

function hslHex(h: number, s: number, l: number): string {
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const c = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(c * 255)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

export function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x! + 0.05) / (y! + 0.05);
}

/** Dark text that sits on the accent. */
export const ON_ACCENT = '#15151a';

/** Any hue, lightened until it reads (≥ 7:1) with dark text on it and on the dark background. */
function accentFor(hue: number, sat: number, background: string): string {
  for (let l = 0.66; l <= 0.92; l += 0.02) {
    const c = hslHex(hue, sat, l);
    if (contrast(c, ON_ACCENT) >= 7 && contrast(c, background) >= 7) return c;
  }
  return '#ffe14d';
}

export function pickTheme(seed: string): Theme {
  const s = hash(seed);
  const r = rng(s);
  const background = hslHex(r.range(0, 360), r.range(0.2, 0.5), r.range(0.03, 0.09));
  const accent = accentFor(r.range(0, 360), r.range(0.75, 1), background);
  const full = r.next() < 0.33;
  const photoTop = full ? 0 : Math.round(r.range(420, 560));
  const photoHeight = full ? 1920 : Math.round(r.range(720, 960));
  return {
    accent,
    background,
    full,
    photoTop,
    photoHeight,
    titleSize: Math.round(r.range(80, 104)),
    titleAlign: r.next() < 0.6 ? 'center' : 'left',
    titleTilt: Math.round(r.range(-2, 2) * 10) / 10,
    captionTop: full
      ? Math.round(r.range(1120, 1300))
      : Math.min(1420, photoTop + photoHeight + 40),
    storyCaptionTop: Math.round(r.range(920, 1280)),
    dim: full ? r.range(0.35, 0.5) : 0,
    caption: r.pick(['plain', 'box', 'tilt', 'under'] as const),
    seed: s,
    // Own stream so older looks stay the same.
    panel: rng(s ^ 0x9e3779b9).next() < 0.5 ? 'light' : 'dark',
  };
}

/** Per-beat variation: mostly the reel's caption style, entries and leans change beat to beat. */
export function beatLook(theme: Theme, key: string): BeatLook {
  const r = rng(theme.seed ^ hash(key));
  return {
    entry: r.pick(['pop', 'slide', 'zoom', 'drop', 'swing'] as const),
    caption: r.next() < 0.7 ? theme.caption : r.pick(['plain', 'box', 'tilt', 'under'] as const),
    tilt: Math.round(r.range(-3, 3) * 10) / 10,
    side: r.next() < 0.5 ? -1 : 1,
    punch: r.range(0.05, 0.11),
  };
}

/** How hard the picture punches in now: a quick 0.3 s bump at each beat and every PACE.maxStill seconds. */
export function punch(
  now: number,
  beats: number[],
  strength = 0.07,
): { bump: number; side: number } {
  const last = beats.filter((b) => b <= now).at(-1);
  if (last === undefined) return { bump: 0, side: 0 };
  const k = Math.floor((now - last) / PACE.maxStill);
  const since = now - last - k * PACE.maxStill;
  const n = beats.indexOf(last) + k;
  return { bump: strength * Math.max(0, 1 - since / 0.3), side: n % 2 ? 1 : -1 };
}

/**
 * Photo opacity `t` seconds into the reel for a photo that came in at `at` (#492). The opening photo
 * is there from frame 0: Shorts show the first frame in the feed, and a blank one gets swiped.
 */
export function photoFade(t: number, at: number): number {
  if (at <= 0) return 1;
  return Math.min(1, Math.max(0, (t - at) / 0.25));
}

/** How far the hook has come in (0..1 spring → 0.6..1): readable on frame 0, still settling (#492). */
export const openingPop = (pop: number) => 0.6 + 0.4 * pop;
