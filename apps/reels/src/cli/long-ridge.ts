/**
 * Heights of the ground along a kept road, for the `ridge` chart (#1168). Prints them as JSON.
 *   pnpm --filter reels -s long:ridge jecheon-samcheok-plan 128.46 129.145
 * The two numbers cut the road to the part between those longitudes. Only the first line of the
 * file is walked, so use a hand-drawn plan or a road that is one line.
 */
import { readFile } from 'node:fs/promises';
import sharp from 'sharp';
import type { LonLat } from '../long/geo.ts';
import { along, metres, tilePixel } from '../long/ridge.ts';

/** About 60 m a pixel in Korea. */
const ZOOM = 11;
const POINTS = 120;

const [name = '', from = '-180', to = '180'] = process.argv.slice(2);
if (!/^[a-z0-9-]+$/.test(name) || !(Number(from) < Number(to)))
  throw new Error('쓰는 법: long:ridge <long/roads의 이름> [서쪽 경도] [동쪽 경도]');
const roads = JSON.parse(await readFile(`long/roads/${name}.json`, 'utf8')) as LonLat[][];
const line = roads[0]?.filter(([lon]) => lon >= Number(from) && lon <= Number(to)) ?? [];
if (line.length < 2) throw new Error('그 사이에는 길이 없어요');

const { points, km } = along(line, POINTS);
const places = points.map(([lon, lat]) => tilePixel(lon, lat, ZOOM));
const tiles = new Map(
  await Promise.all(
    [...new Set(places.map((p) => `${p.x}/${p.y}`))].map(async (key) => {
      const res = await fetch(
        `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${ZOOM}/${key}.png`,
        { signal: AbortSignal.timeout(20_000) },
      );
      if (!res.ok) throw new Error(`땅 높이를 못 받았어요 (${res.status})`);
      const raw = await sharp(Buffer.from(await res.arrayBuffer()))
        .removeAlpha()
        .raw()
        .toBuffer();
      return [key, raw] as const;
    }),
  ),
);
const heights = places.map((p) => {
  const at = (p.py * 256 + p.px) * 3;
  const [r, g, b] = tiles.get(`${p.x}/${p.y}`)!.subarray(at, at + 3);
  return Math.round(metres(r!, g!, b!));
});
console.log(JSON.stringify({ km: Math.round(km), heights }));
