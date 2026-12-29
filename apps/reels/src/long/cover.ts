/**
 * The first screen and thumbnail of a map explainer (#800): the country it is about with a big
 * number beside it, instead of a landscape photo that says nothing about the question. A ladder
 * episode has no country, so it takes one telling photo instead (#821).
 */
import { PHOTO, regionError, type RegionChart } from './long.ts';

export interface LongCover {
  map?: RegionChart;
  /** Instead of a map: one Commons photo over the whole frame, its subject away from the words. */
  photo?: string;
  /** Where the words go: the side of the frame the country leaves free. */
  at: 'left' | 'right' | 'top';
  /** One or two big lines ("길이 4,300km", "폭 175km"). */
  big: string[];
  /** A smaller line under them, best the question. */
  small?: string;
}

/** Frame areas (1920×1080 px) the words take. */
export const COVER_BOXES = {
  left: { x: 80, y: 150, w: 900, h: 680 },
  right: { x: 940, y: 150, w: 900, h: 680 },
  top: { x: 80, y: 50, w: 1760, h: 330 },
} as const;
/** Subtitles start here. */
const SUBTITLE_TOP = 890;
/** Type sizes of the lines, the room inside a line's plate and between plates (px). */
export const COVER_TYPE = { big: 128, small: 74, pad: 34, gap: 18 } as const;

/** Width of a line on its plate, from measured widths of the font's Hangul, spaces and the rest. */
function plateWidth(text: string, size: number): number {
  const em = [...text].reduce(
    (n, c) => n + (c === ' ' ? 0.22 : /[가-힣]/.test(c) ? 0.88 : 0.55),
    0,
  );
  return em * size + COVER_TYPE.pad * 2;
}

/** Width of the big lines together: at the top they sit side by side. */
function bigWidth(big: string[], at: LongCover['at'], size: number): number {
  const widths = big.map((b) => plateWidth(b, size));
  return at === 'top'
    ? widths.reduce((a, w) => a + w + COVER_TYPE.gap, -COVER_TYPE.gap)
    : Math.max(...widths);
}

/** Where the words of a photo thumbnail go: wider than in the video, where they share it with subtitles. */
const THUMB_BOXES = {
  left: { x: 50, y: 60, w: 1120, h: 960 },
  right: { x: 750, y: 60, w: 1120, h: 960 },
  top: { x: 50, y: 30, w: 1820, h: 480 },
} as const;
const THUMB_MAX = { big: 220, small: 112 } as const;

/**
 * The words of the thumbnail (#1032), as large as their side allows: at the size a phone
 * lists videos the video's own sizes were hard to read. A map keeps those, as coverClash checked them.
 */
export function thumbLayout(c: LongCover): {
  box: { x: number; y: number; w: number; h: number };
  big: number;
  small: number;
} {
  const { big, small } = COVER_TYPE;
  if (!c.photo) return { box: COVER_BOXES[c.at], big, small };
  const box = THUMB_BOXES[c.at];
  const fit = (min: number, max: number, width: (size: number) => number) => {
    let size = max;
    while (size > min && width(size) > box.w) size -= 2;
    return size;
  };
  return {
    box,
    big: fit(big, THUMB_MAX.big, (n) => bigWidth(c.big, c.at, n)),
    small: fit(small, THUMB_MAX.small, (n) => plateWidth(c.small ?? '', n)),
  };
}

/** Seconds into the hook when an opening map is drawn. */
export const COVER_READY = 3.2;

/** When to take the thumbnail: a photo is there at once, a map as late as its hook lasts (#1032). */
export const thumbSecond = (c: LongCover | undefined, hookEnd: number): number =>
  c?.map ? Math.min(COVER_READY, Math.max(0, hookEnd - 0.1)) : 1;

const filled = (x: unknown): x is string => typeof x === 'string' && x.trim().length > 0;

/** Why this cannot be the first screen, or null. Takes unknown: scripts are hand-written JSON. */
export function coverError(x: unknown): string | null {
  const c = (x ?? {}) as Record<string, unknown>;
  if (c.photo !== undefined) {
    if (c.map !== undefined) return '첫 화면은 지도(map)와 사진(photo) 중 하나만 써요';
    if (typeof c.photo !== 'string' || !PHOTO.test(c.photo))
      return '첫 화면 사진은 Commons 파일 이름(File:…)으로 적어요';
  } else {
    const map = (c.map ?? {}) as Record<string, unknown>;
    if (map.kind !== 'region')
      return '첫 화면에는 지역 지도(map, kind: region)나 사진(photo)이 필요해요';
    const bad = regionError(map);
    if (bad) return `첫 화면 ${bad}`;
  }
  if (typeof c.at !== 'string' || !Object.hasOwn(COVER_BOXES, c.at))
    return '첫 화면 at은 left·right·top 중 하나예요';
  const room = COVER_BOXES[c.at as LongCover['at']].w;
  const big = (Array.isArray(c.big) ? c.big : []) as unknown[];
  if (big.length < 1 || big.length > 2 || !big.every(filled)) return '첫 화면 big은 1~2줄이에요';
  if (bigWidth(big, c.at as LongCover['at'], COVER_TYPE.big) > room)
    return `첫 화면 big이 ${c.at} 자리보다 길어요. 줄여요`;
  if (c.small === undefined) return null;
  if (!filled(c.small) || plateWidth(c.small, COVER_TYPE.small) > room)
    return `첫 화면 small이 비었거나 ${c.at} 자리보다 길어요`;
  return null;
}

/** What would hide part of the country (SVG paths in frame pixels), or null. Each piece of land counts by its bounds. */
export function coverClash(paths: string[], at: LongCover['at']): string | null {
  const b = COVER_BOXES[at];
  const lands = paths
    .flatMap((p) => p.split('M').filter(Boolean))
    .map((ring) => {
      const n = (ring.match(/-?[\d.]+/g) ?? []).map(Number);
      const xs = n.filter((_, i) => i % 2 === 0);
      const ys = n.filter((_, i) => i % 2 === 1);
      const [min, max] = [
        (v: number[]) => v.reduce((a, x) => Math.min(a, x), Infinity),
        (v: number[]) => v.reduce((a, x) => Math.max(a, x), -Infinity),
      ];
      return { left: min(xs), right: max(xs), top: min(ys), bottom: max(ys) };
    });
  if (lands.some((l) => l.right > b.x && l.left < b.x + b.w && l.bottom > b.y && l.top < b.y + b.h))
    return `첫 화면 글자(${at})가 나라를 가려요. map.view나 at을 바꿔요`;
  if (lands.some((l) => l.bottom > SUBTITLE_TOP))
    return '첫 화면 자막이 나라를 가려요. map.view를 위로 옮기거나 span을 키워요';
  return null;
}
