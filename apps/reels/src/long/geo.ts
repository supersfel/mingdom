/**
 * Region maps (#789): the satellite maps of the channels that do well without AI pictures
 * ("호주 서해안", "1·4 후퇴"). NASA GIBS serves plate carrée (EPSG:4326), so a degree box maps to
 * the frame linearly; 16:9 frames take 16:9 degree boxes.
 */
export type LonLat = [number, number];
export interface Box {
  west: number;
  east: number;
  south: number;
  north: number;
}

const ASPECT = 16 / 9;

/** The 16:9 box around points, with room around them (and never tighter than 3° wide). */
export function fitBox(points: LonLat[], pad = 0.35): Box {
  const lons = points.map((p) => p[0]);
  const lats = points.map((p) => p[1]);
  const cx = (Math.min(...lons) + Math.max(...lons)) / 2;
  const cy = (Math.min(...lats) + Math.max(...lats)) / 2;
  let w = (Math.max(...lons) - Math.min(...lons)) * (1 + pad);
  let h = (Math.max(...lats) - Math.min(...lats)) * (1 + pad);
  w = Math.max(w, h * ASPECT, 3);
  h = w / ASPECT;
  return { west: cx - w / 2, east: cx + w / 2, south: cy - h / 2, north: cy + h / 2 };
}

export function viewBox(v: { lat: number; lon: number; span: number }): Box {
  const h = v.span / ASPECT;
  return {
    west: v.lon - v.span / 2,
    east: v.lon + v.span / 2,
    south: v.lat - h / 2,
    north: v.lat + h / 2,
  };
}

export function toXY(b: Box, lon: number, lat: number, w: number, h: number) {
  return {
    x: Math.round(((lon - b.west) / (b.east - b.west)) * w * 10) / 10,
    y: Math.round(((b.north - lat) / (b.north - b.south)) * h * 10) / 10,
  };
}

/** The outline is 4 px wide and glows: detail finer than that only turns coasts white. */
const DETAIL = 4;
/** Islands smaller than this many pixels are left out, their outlines being all there is to see. */
const SPECK = 16;

/** One SVG path for all rings, without points and islands too fine for the outline. */
export function pathOf(b: Box, rings: LonLat[][], w: number, h: number): string {
  const size = (ring: LonLat[]) => {
    const { west, east, south, north } = boxOf([ring]);
    return Math.max(
      ((east - west) / (b.east - b.west)) * w,
      ((north - south) / (b.north - b.south)) * h,
    );
  };
  const sizes = rings.map(size);
  const biggest = sizes.reduce((a, x) => Math.max(a, x), 0);
  return rings
    .filter((_, i) => sizes[i]! >= SPECK || sizes[i] === biggest)
    .map((ring) => {
      const pts: { x: number; y: number }[] = [];
      for (const [lon, lat] of ring) {
        const p = toXY(b, lon, lat, w, h);
        const last = pts.at(-1);
        if (!last || Math.abs(p.x - last.x) + Math.abs(p.y - last.y) >= DETAIL) pts.push(p);
      }
      const [a, z] = [pts[0], pts.at(-1)];
      if (pts.length > 1 && a && z && a.x === z.x && a.y === z.y) pts.pop();
      return pts.length > 2 ? `M${pts.map((p) => `${p.x} ${p.y}`).join('L')}Z` : '';
    })
    .join('');
}

type Geometry =
  | { type: 'Polygon'; coordinates: number[][][] }
  | { type: 'MultiPolygon'; coordinates: number[][][][] };

/** Outer rings only: holes would only cost points at this size. */
export function ringsOf(g: Geometry): LonLat[][] {
  const polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
  return polys.map((p) => p[0]!.map((c) => [c[0]!, c[1]!] as LonLat));
}

export function boxOf(rings: LonLat[][]): Box {
  const all = rings.flat();
  return {
    west: Math.min(...all.map((p) => p[0])),
    east: Math.max(...all.map((p) => p[0])),
    south: Math.min(...all.map((p) => p[1])),
    north: Math.max(...all.map((p) => p[1])),
  };
}

const rad = (d: number) => (d * Math.PI) / 180;

/** The shape with its center at [lat, lon], the same size on the ground ("남한을 여기 놓으면"). */
export function moveShape(rings: LonLat[][], [lat, lon]: [number, number]): LonLat[][] {
  const b = boxOf(rings);
  const cx = (b.west + b.east) / 2;
  const cy = (b.south + b.north) / 2;
  const k = Math.cos(rad(cy)) / Math.cos(rad(lat));
  return rings.map((r) => r.map(([x, y]) => [lon + (x - cx) * k, lat + (y - cy)] as LonLat));
}

/** A name whose UTF-8 bytes were read as Latin-1 ("RegiÃ³n"), put right; any other name as it is. */
function repaired(name: string): string {
  try {
    const bytes = Uint8Array.from(name, (c) => {
      if (c.charCodeAt(0) > 255) throw new RangeError();
      return c.charCodeAt(0);
    });
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return name;
  }
}

/** Whether a geoBoundaries name is the one a script asks for (Chile's come garbled). */
export function sameArea(served: string, asked: string): boolean {
  return repaired(served).toLowerCase() === asked.toLowerCase();
}
