import type { Place, PlaceCategory } from './places.ts';

/** Candidate places as map pins (#163). Only places with a cited coordinate get a pin. */

export interface Pin {
  id: string;
  name: string;
  lat: number;
  lng: number;
  category: PlaceCategory;
  picked: boolean;
}

export type Bounds = [[number, number], [number, number]];

export function mapPins(
  places: readonly Place[],
  picks: readonly string[],
): { pins: Pin[]; missing: number; bounds: Bounds | null } {
  const pins: Pin[] = [];
  for (const p of places) {
    if (!p.coord) continue;
    pins.push({
      id: p.id,
      name: p.name,
      lat: p.coord.lat,
      lng: p.coord.lng,
      category: p.category,
      picked: picks.includes(p.id),
    });
  }
  // Picked pins last, so they are drawn on top of the rest.
  pins.sort((a, b) => Number(a.picked) - Number(b.picked));
  const bounds: Bounds | null = pins.length
    ? [
        [Math.min(...pins.map((p) => p.lat)), Math.min(...pins.map((p) => p.lng))],
        [Math.max(...pins.map((p) => p.lat)), Math.max(...pins.map((p) => p.lng))],
      ]
    : null;
  return { pins, missing: places.length - pins.length, bounds };
}
