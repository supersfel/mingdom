/**
 * Region map data for long-form (#789), made before rendering so the video needs no network:
 * a NASA Blue Marble crop (GIBS, public domain) for the box, and area outlines from
 * geoBoundaries (CC BY 4.0, named in the description) turned into SVG paths for the frame.
 */
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  boxOf,
  fitBox,
  moveShape,
  pathOf,
  ringsOf,
  sameArea,
  toXY,
  viewBox,
  type Box,
  type LonLat,
} from '../long/geo.ts';
import type { RegionChart, RoadColor } from '../long/long.ts';
import { askJpeg, isJpeg } from '../long/map-picture.ts';
import { roadPath } from '../long/roads.ts';

export const MAP_W = 1920;
export const MAP_H = 1080;
const CACHE = join(homedir(), '.mingdom', 'geo');
const ROADS = fileURLToPath(new URL('../../long/roads/', import.meta.url));

export interface RegionData {
  file: string;
  areas: string[];
  korea?: string;
  pins: { name: string; x: number; y: number }[];
  roads?: { d: string; color: RoadColor }[];
  line?: { x1: number; y1: number; x2: number; y2: number; label: string };
  /** Where the value sits: the middle of the first area. */
  center?: { x: number; y: number };
  label?: string;
  value?: string;
}

/** `ok` looks at a kept file: a bad one is fetched again. */
async function cached(
  name: string,
  fetcher: () => Promise<Buffer>,
  ok: (kept: Buffer) => boolean = () => true,
): Promise<string> {
  const file = join(CACHE, name);
  if (existsSync(file) && ok(await readFile(file))) return file;
  await mkdir(CACHE, { recursive: true });
  await writeFile(file, await fetcher());
  return file;
}

async function get(url: string): Promise<Buffer> {
  const res = await fetch(url, { headers: { 'user-agent': 'mingdom-reels/1.0' } });
  if (!res.ok) throw new Error(`지도 자료를 받지 못했어요 (${res.status}): ${url.slice(0, 120)}`);
  return Buffer.from(await res.arrayBuffer());
}

/** Outer rings of a country ("KOR") or one of its states ("AUS:Western Australia"). */
export async function areaRings(spec: string): Promise<LonLat[][]> {
  const [iso, name] = spec.split(':') as [string, string | undefined];
  const adm = name ? 'ADM1' : 'ADM0';
  const file = await cached(`${iso}-${adm}.geojson`, async () => {
    const meta = JSON.parse(
      (await get(`https://www.geoboundaries.org/api/current/gbOpen/${iso}/${adm}/`)).toString(),
    ) as { simplifiedGeometryGeoJSON: string };
    return get(meta.simplifiedGeometryGeoJSON);
  });
  const fc = JSON.parse(await readFile(file, 'utf8')) as {
    features: { properties: { shapeName: string }; geometry: Parameters<typeof ringsOf>[0] }[];
  };
  const hits = name
    ? fc.features.filter((f) => sameArea(f.properties.shapeName, name))
    : fc.features;
  if (!hits.length) {
    const names = fc.features.map((f) => f.properties.shapeName).join(', ');
    throw new Error(`"${spec}"을 찾지 못했어요. 있는 이름: ${names.slice(0, 300)}`);
  }
  return hits.flatMap((f) => ringsOf(f.geometry));
}

/** The satellite picture (or the mountains) of a box, 1920×1080. */
export async function satellite(b: Box, terrain = false): Promise<string> {
  const bbox = [b.south, b.west, b.north, b.east].map((n) => n.toFixed(4)).join(',');
  const layer = terrain ? 'ASTER_GDEM_Color_Shaded_Relief' : 'BlueMarble_ShadedRelief_Bathymetry';
  const name = `${terrain ? 'dem' : 'bm'}-${createHash('sha256').update(bbox).digest('hex').slice(0, 16)}.jpg`;
  const ask = () =>
    get(
      `https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.3.0&LAYERS=${layer}&CRS=EPSG:4326&BBOX=${bbox}&WIDTH=${MAP_W}&HEIGHT=${MAP_H}&FORMAT=image/jpeg`,
    );
  return cached(name, () => askJpeg(ask), isJpeg);
}

/** Everything the frame draws for one region chart; the picture is copied into `dir/file`. */
export async function regionData(c: RegionChart, dir: string, file: string): Promise<RegionData> {
  const areas = await Promise.all((c.areas ?? []).map(areaRings));
  const korea = c.korea ? moveShape(await areaRings('KOR'), [c.korea.lat, c.korea.lon]) : undefined;
  const points: LonLat[] = [
    ...areas.flat(2),
    ...(korea?.flat() ?? []),
    ...(c.pins ?? []).map((p) => [p.lon, p.lat] as LonLat),
    ...(c.line ? [c.line.from, c.line.to].map((p) => [p.lon, p.lat] as LonLat) : []),
  ];
  const box = c.view ? viewBox(c.view) : fitBox(points);
  const roads = await Promise.all(
    (c.roads ?? []).map(async (r) => ({
      d: roadPath(
        box,
        JSON.parse(await readFile(join(ROADS, `${r.file}.json`), 'utf8')) as LonLat[][],
        MAP_W,
        MAP_H,
      ),
      color: r.color ?? 'new',
    })),
  );
  await copyFile(await satellite(box, c.terrain), join(dir, file));
  const xy = (lon: number, lat: number) => toXY(box, lon, lat, MAP_W, MAP_H);
  const first = areas[0] ? boxOf(areas[0]) : undefined;
  return {
    file,
    areas: areas.map((r) => pathOf(box, r, MAP_W, MAP_H)),
    ...(roads.length ? { roads } : {}),
    ...(korea ? { korea: pathOf(box, korea, MAP_W, MAP_H) } : {}),
    pins: (c.pins ?? []).map((p) => ({ name: p.name, ...xy(p.lon, p.lat) })),
    ...(c.line
      ? (() => {
          const a = xy(c.line.from.lon, c.line.from.lat);
          const z = xy(c.line.to.lon, c.line.to.lat);
          return { line: { x1: a.x, y1: a.y, x2: z.x, y2: z.y, label: c.line.label } };
        })()
      : {}),
    ...(first
      ? { center: xy((first.west + first.east) / 2, (first.south + first.north) / 2) }
      : // No area to sit on: the number goes up top, clear of the pins and the subtitle.
        { center: { x: MAP_W / 2, y: MAP_H * 0.2 } }),
    ...(c.label ? { label: c.label } : {}),
    ...(c.value ? { value: c.value } : {}),
  };
}
