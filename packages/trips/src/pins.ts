import type { Place, PlaceCategory } from './places.ts';

/** Candidate places as map pins (#163). Only places with a cited coordinate get a pin. */

export interface Pin {
  id: string;
  name: string;
  lat: number;
  lng: number;
  category: PlaceCategory | 'stay';
  picked: boolean;
  /** Short Korean name drawn on the map (사용자 2026-12-14: "한글로 찍어 줘야 지도만 봐도 분석"). */
  label: string;
  /** Hotels and my ♥ places keep their label at every zoom; the rest only when zoomed in. */
  strong: boolean;
}

export type Bounds = [[number, number], [number, number]];

export function mapPins(
  places: readonly Place[],
  picks: readonly string[],
  /** Hotels to show too (숙소 탭), the chosen one marked like a pick. */
  stays: readonly {
    id: string;
    name: string;
    short?: string;
    coord?: { lat: number; lng: number };
  }[] = [],
  chosenStay: string | null = null,
): { pins: Pin[]; missing: number; bounds: Bounds | null } {
  const pins: Pin[] = [];
  for (const s of stays) {
    if (!s.coord) continue;
    pins.push({
      lat: s.coord.lat,
      lng: s.coord.lng,
      id: s.id,
      label: s.short ?? shortName(s.name),
      strong: true,
      name: s.name,
      category: 'stay',
      picked: s.id === chosenStay,
    });
  }
  for (const p of places) {
    if (!p.coord) continue;
    pins.push({
      id: p.id,
      name: p.name,
      lat: p.coord.lat,
      lng: p.coord.lng,
      category: p.category,
      picked: picks.includes(p.id),
      label: shortName(p.name),
      strong: picks.includes(p.id),
    });
  }
  // Picked pins last, so they are drawn on top of the rest.
  pins.sort((a, b) => Number(a.picked) - Number(b.picked));
  // With hotels on the map, frame the hotels: the sights around them stay visible but far ones
  // (Toyota, the zoo) would zoom the map out until the hotels overlap.
  const framed = pins.some((p) => p.category === 'stay')
    ? pins.filter((p) => p.category === 'stay' || p.picked)
    : pins;
  const bounds: Bounds | null = framed.length
    ? [
        [Math.min(...framed.map((p) => p.lat)), Math.min(...framed.map((p) => p.lng))],
        [Math.max(...framed.map((p) => p.lat)), Math.max(...framed.map((p) => p.lng))],
      ]
    : null;
  return { pins, missing: places.filter((p) => !p.coord).length, bounds };
}

/** "나고야성 (혼마루 궁전)" → "나고야성": the name without its explanation, for a map label. */
export function shortName(name: string): string {
  const base = name.replace(/\s*[(（].*?[)）]\s*/g, ' ').trim();
  return base.length > 12 ? `${base.slice(0, 11).trimEnd()}…` : base;
}
