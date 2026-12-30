/**
 * Real roads on the region map (#1060): "왜 이 길은 돌아갈까" needs the road's own shape. Shapes come
 * from OpenStreetMap once (`long:road`) and are kept in `long/roads/<name>.json`.
 */
import { toXY, type Box, type LonLat } from './geo.ts';
import type { LongScript, RegionChart } from './long.ts';

/** Drops points closer than `tol` degrees to the straight line between their neighbours (Douglas–Peucker). */
export function simplify(line: LonLat[], tol: number): LonLat[] {
  const [a, z] = [line[0], line.at(-1)];
  if (line.length < 3 || !a || !z) return line;
  const [dx, dy] = [z[0] - a[0], z[1] - a[1]];
  const len = Math.hypot(dx, dy);
  let far = 0;
  let at = 0;
  for (let i = 1; i < line.length - 1; i++) {
    const [px, py] = [line[i]![0] - a[0], line[i]![1] - a[1]];
    const d = len ? Math.abs(px * dy - py * dx) / len : Math.hypot(px, py);
    if (d > far) [far, at] = [d, i];
  }
  if (far <= tol) return [a, z];
  return [...simplify(line.slice(0, at + 1), tol).slice(0, -1), ...simplify(line.slice(at), tol)];
}

export interface OsmWay {
  type: string;
  tags?: { ref?: string; highway?: string };
  geometry?: { lat: number; lon: number }[];
}

/** About 50 m: less than a pixel on the closest map we draw. */
const TOLERANCE = 0.0005;

/** The map also holds roads that are only drawn or being built; they must not look like real ones. */
const UNBUILT = new Set(['proposed', 'construction']);

/** The lines of one road, ramps left out: "E60" is expressway 60, "44" the ordinary road 44, "P5" the unbuilt part of road 5. */
export function roadsOf(ways: OsmWay[], ref: string): LonLat[][] {
  const [kind, number] = [ref.match(/^[EP]/)?.[0], ref.replace(/^[EP]/, '')];
  const near = (n: number) => Math.round(n * 1e4) / 1e4;
  return ways
    .filter(
      (w) =>
        !w.tags?.highway?.endsWith('_link') &&
        UNBUILT.has(w.tags?.highway ?? '') === (kind === 'P') &&
        (w.tags?.highway === 'motorway') === (kind === 'E') &&
        w.tags?.ref
          ?.split(';')
          .map((r) => r.trim())
          .includes(number),
    )
    .map((w) =>
      simplify(
        (w.geometry ?? []).map((p) => [near(p.lon), near(p.lat)] as LonLat),
        TOLERANCE,
      ),
    )
    .filter((l) => l.length > 1);
}

/** One open SVG path for all lines that touch the frame. */
export function roadPath(b: Box, lines: LonLat[][], w: number, h: number): string {
  return lines
    .filter((l) => l.some(([x, y]) => x >= b.west && x <= b.east && y >= b.south && y <= b.north))
    .map(
      (l) =>
        `M${l
          .map(([lon, lat]) => toXY(b, lon, lat, w, h))
          .map((p) => `${p.x} ${p.y}`)
          .join('L')}`,
    )
    .join('');
}

/** Every region map of a script, the cover's too. */
export const regionCharts = (s: LongScript): RegionChart[] => [
  ...(s.cover?.map ? [s.cover.map] : []),
  ...s.chapters.flatMap((c) =>
    c.lines.flatMap((l) => (l.chart?.kind === 'region' ? [l.chart] : [])),
  ),
];

/** Credits for the description: only what the video's maps are made of. */
export function mapCredits(charts: RegionChart[]): string[] {
  const any = (f: (c: RegionChart) => unknown) => charts.some((c) => Boolean(f(c)));
  return [
    ...(any((c) => !c.terrain) ? ['위성 지도: NASA Blue Marble (GIBS, 퍼블릭 도메인)'] : []),
    ...(any((c) => c.terrain)
      ? ['지형 지도: ASTER GDEM is a product of METI and NASA (NASA GIBS)']
      : []),
    ...(any((c) => c.areas?.length || c.korea)
      ? ['경계: geoBoundaries (CC BY 4.0) – https://www.geoboundaries.org']
      : []),
    ...(any((c) => c.roads?.length)
      ? ['도로: © OpenStreetMap contributors (ODbL) – https://www.openstreetmap.org/copyright']
      : []),
  ];
}

/** `long:road` arguments: road number and box, one or more times; null when any is malformed. */
export function roadPairs(args: string[]): { ref: string; box: string }[] | null {
  const pairs = Array.from({ length: Math.ceil(args.length / 2) }, (_, i) => ({
    ref: args[i * 2] ?? '',
    box: args[i * 2 + 1] ?? '',
  }));
  const ok = pairs.every(
    (p) => /^[EP]?\d+$/.test(p.ref) && /^\d+(\.\d+)?(,\d+(\.\d+)?){3}$/.test(p.box),
  );
  return pairs.length && ok ? pairs : null;
}
