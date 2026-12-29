/**
 * Makes `sims/korea.json` for clock sims (#1017): South Korea's outline as one SVG path and
 * 10,500 dot spots spread by each province's share of the population, so dots gather where
 * people live (Seoul, Gyeonggi) instead of evenly over the mountains.
 * Outlines: geoBoundaries ADM1 (CC BY 4.0). Shares: 주민등록 인구 2025년 말 기준 어림 (staging only).
 *   node --experimental-strip-types src/cli/korea-dots.ts
 */
import { writeFile } from 'node:fs/promises';
import type { Box, LonLat } from '../long/geo.ts';
import { pathOf, toXY } from '../long/geo.ts';
import { areaRings } from './long-map.ts';

/** Percent of people, rounded (2025, 행정안전부 주민등록 인구 통계 어림). */
export const SHARE: Record<string, number> = {
  Gyeonggi: 26.6,
  Seoul: 18.1,
  Busan: 6.4,
  'South Gyeongsang': 6.1,
  Incheon: 5.9,
  'North Gyeongsang': 4.9,
  Daegu: 4.6,
  'South Chungcheong': 4.2,
  'South Jeolla': 3.5,
  'North Jeolla': 3.4,
  'North Chungcheong': 3.1,
  Gangwon: 2.9,
  Daejeon: 2.8,
  Gwangju: 2.7,
  Ulsan: 2.1,
  Jeju: 1.3,
  Sejong: 0.8,
};

/** Ulleungdo and Dokdo included. Longitude squeezed by cos(36°) so the shape is true. */
export const BOX: Box = { west: 124.5, east: 132.0, south: 33.0, north: 38.7 };
export const MAP = { w: 960, h: Math.round((960 * 5.7) / (7.5 * Math.cos((36 * Math.PI) / 180))) };

export function inside(ring: LonLat[], lon: number, lat: number): boolean {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]!;
    const [xj, yj] = ring[j]!;
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

/** Small, seeded random numbers so the map is the same every render. */
export function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

if (process.argv[1]?.endsWith('korea-dots.ts')) {
  const rand = seeded(2025);
  const all: LonLat[][] = [];
  const dots: [number, number][] = [];
  const total = 10500;
  for (const [name, pct] of Object.entries(SHARE)) {
    const rings = await areaRings(`KOR:${name}`);
    all.push(...rings);
    const lons = rings.flat().map((p) => p[0]);
    const lats = rings.flat().map((p) => p[1]);
    const [w, e, s, n] = [
      Math.min(...lons),
      Math.max(...lons),
      Math.min(...lats),
      Math.max(...lats),
    ];
    const want = Math.max(8, Math.round((total * pct) / 100));
    let got = 0;
    for (let tries = 0; got < want && tries < want * 400; tries++) {
      const lon = w + rand() * (e - w);
      const lat = s + rand() * (n - s);
      if (!rings.some((r) => inside(r, lon, lat))) continue;
      const p = toXY(BOX, lon, lat, MAP.w, MAP.h);
      dots.push([Math.round(p.x), Math.round(p.y)]);
      got++;
    }
  }
  // Shuffle so dots light up all over the country, not province by province.
  for (let i = dots.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [dots[i], dots[j]] = [dots[j]!, dots[i]!];
  }
  const out = { w: MAP.w, h: MAP.h, path: pathOf(BOX, all, MAP.w, MAP.h), dots };
  await writeFile('sims/korea.json', JSON.stringify(out));
  console.log(`dots ${dots.length}, path ${out.path.length} chars, ${MAP.w}×${MAP.h}`);
}
