import { mapUrl } from './plan.ts';
import type { Place, PlaceCategory } from './places.ts';
import type { Stay } from './stays.ts';

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const LAYER: Record<PlaceCategory, string> = {
  sight: '🏯 구경하기',
  view: '🏯 구경하기',
  activity: '🏯 구경하기',
  indoor: '🏛️ 실내 구경',
  food: '🍜 맛집',
  cafe: '☕ 카페·쉬기',
  shop: '🛍️ 쇼핑',
  onsen: '♨️ 온천',
};

interface Pin {
  name: string;
  lat: number;
  lng: number;
  lines: string[];
}

/**
 * Every candidate and the given hotels as a KML file for Google My Maps (내 지도 → 가져오기), so they show as
 * pins in the Google Maps app (사용자 2026-12-14: "구글 지도 들어가면 후보들 다 핀으로"). Korean
 * names, a short description, and a link to the real Google place for its reviews.
 */
export function tripKml({
  places,
  picks,
  stays,
}: {
  places: readonly Place[];
  picks: readonly string[];
  stays: readonly Stay[];
}): string {
  const layers = new Map<string, Pin[]>();
  const add = (layer: string, pin: Pin) => layers.set(layer, [...(layers.get(layer) ?? []), pin]);
  for (const p of places) {
    if (!p.coord) continue;
    add(picks.includes(p.id) ? '♥ 고른 곳' : LAYER[p.category], {
      name: p.name,
      ...p.coord,
      lines: [
        p.blurb,
        p.hours ? `영업 ${p.hours}` : '',
        p.price ? `요금 ${p.price}` : '',
        p.access ? `가는 법 ${p.access.text}` : '',
        `${p.ja} · 구글 후기: ${mapUrl(p.map)}`,
      ],
    });
  }
  for (const s of stays) {
    if (!s.coord) continue;
    add('🏨 숙소', {
      name: s.name,
      ...s.coord,
      lines: [`${s.near} · ${s.price}`, s.access ?? '', `${s.ja} · 구글 후기: ${mapUrl(s.map)}`],
    });
  }
  const order = ['♥ 고른 곳', ...new Set(Object.values(LAYER)), '🏨 숙소'];
  const body = order
    .filter((l) => layers.has(l))
    .map(
      (l) =>
        `<Folder><name>${esc(l)}</name>${layers
          .get(l)!
          .map(
            (p) =>
              `<Placemark><name>${esc(p.name)}</name><description>${esc(p.lines.filter(Boolean).join('\n'))}</description><Point><coordinates>${p.lng},${p.lat},0</coordinates></Point></Placemark>`,
          )
          .join('')}</Folder>`,
    )
    .join('');
  return `<?xml version="1.0" encoding="UTF-8"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>나고야 여행 후보</name>${body}</Document></kml>`;
}
