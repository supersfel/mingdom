/**
 * Mountains cut open along a road (#1168): how much of a road is under the ground cannot be seen
 * from above. Heights come from open terrain tiles once (`long:ridge`) and stay in the script.
 */
import type { LonLat } from './geo.ts';
import type { LongScript } from './long.ts';

export interface RidgeChart {
  kind: 'ridge';
  title: string;
  /** Real length of the way, as the sources give it. */
  km: number;
  /** Metres above the sea at even steps, from the first end to the second. */
  heights: number[];
  ends: [string, string];
}

const MIN_POINTS = 8;
const MAX_POINTS = 200;
const END_MAX = 8;
/** Above the peak for its name, and ground under the lowest place. */
const ROOM = { top: 76, bottom: 40 } as const;

const rad = (deg: number) => (deg * Math.PI) / 180;
const KM_PER_DEGREE = 111.32;

/** `count` places at even distances along a line, and its length. */
export function along(line: LonLat[], count: number): { points: LonLat[]; km: number } {
  const far = [0];
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1]!, line[i]!];
    const east = (b[0] - a[0]) * Math.cos(rad((a[1] + b[1]) / 2));
    far.push(far[i - 1]! + Math.hypot(east, b[1] - a[1]) * KM_PER_DEGREE);
  }
  const km = far.at(-1)!;
  let i = 1;
  const points = Array.from({ length: count }, (_, n): LonLat => {
    const d = (km * n) / (count - 1);
    while (i < line.length - 1 && far[i]! < d) i++;
    const [a, b] = [line[i - 1]!, line[i]!];
    const k = (d - far[i - 1]!) / (far[i]! - far[i - 1]! || 1);
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  });
  return { points, km };
}

/** Which web-map tile (256 px) holds a place, and where on it. */
export function tilePixel(lon: number, lat: number, zoom: number) {
  const size = 2 ** zoom;
  const across = ((lon + 180) / 360) * size;
  const down = ((1 - Math.asinh(Math.tan(rad(lat))) / Math.PI) / 2) * size;
  const [x, y] = [Math.floor(across), Math.floor(down)];
  return { x, y, px: Math.floor((across - x) * 256), py: Math.floor((down - y) * 256) };
}

/** Terrarium encoding of the terrain tiles. */
export const metres = (r: number, g: number, b: number) => r * 256 + g + b / 256 - 32768;

/** The ground, the straight way between its ends and the highest place, in pixels. */
export function ridgeLayout(heights: readonly number[], w: number, h: number) {
  const [low, high] = [Math.min(...heights), Math.max(...heights)];
  const tall = h - ROOM.top - ROOM.bottom;
  const land = heights.map((m, i) => ({
    x: (w * i) / (heights.length - 1),
    y: h - ROOM.bottom - (tall * (m - low)) / (high - low || 1),
  }));
  return {
    land,
    road: [land[0]!, land.at(-1)!] as const,
    peak: { ...land[heights.indexOf(high)]!, metres: high },
  };
}

export function ridgeError(c: Record<string, unknown>): string | null {
  const name = (x: unknown, max: number) =>
    typeof x === 'string' && x.trim().length > 0 && x.length <= max;
  const heights = (Array.isArray(c.heights) ? c.heights : []) as unknown[];
  const ends = (Array.isArray(c.ends) ? c.ends : []) as unknown[];
  const ok =
    name(c.title, 24) &&
    Number.isFinite(c.km) &&
    Number(c.km) > 0 &&
    heights.length >= MIN_POINTS &&
    heights.length <= MAX_POINTS &&
    heights.every((m) => Number.isFinite(m) && Number(m) > -500 && Number(m) < 8900) &&
    ends.length === 2 &&
    ends.every((e) => name(e, END_MAX));
  return ok
    ? null
    : `ridge chart에는 title(24자까지), km, heights(미터 ${MIN_POINTS}~${MAX_POINTS}개, long:ridge가 뽑아 줘요), ends(이름 2개, ${END_MAX}자까지)가 필요해요`;
}

/** The description line for the heights, when the video shows any. */
export const ridgeCredits = (s: LongScript): string[] =>
  s.chapters.some((c) => c.lines.some((l) => l.chart?.kind === 'ridge'))
    ? [
        '땅 높이: Terrain Tiles (Mapzen, AWS Open Data) – SRTM courtesy of the U.S. Geological Survey',
      ]
    : [];
