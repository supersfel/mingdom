import { describe, expect, it } from 'vitest';
import { stayReach } from './stay-reach.ts';
import type { Place } from './places.ts';

const place = (id: string, lat: number, lng: number): Place =>
  ({ id, name: id, area: 'nagoya', category: 'sight', coord: { lat, lng } }) as unknown as Place;

describe('stayReach', () => {
  const hotel = { coord: { lat: 35.17, lng: 136.88 } };
  it('averages travel to the picked places and counts the close ones', () => {
    const near = place('near', 35.171, 136.881); // ~150m: walk
    const far = place('far', 35.2, 136.95); // ~7km: transit
    const r = stayReach(hotel, [near, far]);
    expect(r).not.toBeNull();
    expect(r!.counted).toBe(2);
    expect(r!.within15).toBe(1);
    expect(r!.avg).toBeGreaterThan(5);
    expect(r!.nearest[0]!.place.id).toBe('near');
  });
  it('skips places without a pin and returns null when none are left', () => {
    const nopin = { id: 'x', name: 'x', area: 'nagoya', category: 'sight' } as unknown as Place;
    expect(stayReach(hotel, [nopin])).toBeNull();
    expect(stayReach({}, [place('a', 35, 136)])).toBeNull();
  });
});

import { mapStopsEmbedUrl } from './plan.ts';
describe('mapStopsEmbedUrl', () => {
  it('puts the first place as start and the rest as stops, at most 10 in all', () => {
    const url = mapStopsEmbedUrl(['호텔 A', '名古屋城', 'オアシス21']);
    expect(url).toBe(
      `https://www.google.com/maps?saddr=${encodeURIComponent('호텔 A')}&daddr=${encodeURIComponent('名古屋城')}+to:${encodeURIComponent('オアシス21')}&hl=ko&output=embed`,
    );
    const many = mapStopsEmbedUrl(Array.from({ length: 14 }, (_, i) => `p${i}`));
    expect(many.split('+to:')).toHaveLength(9);
    expect(mapStopsEmbedUrl(['x'])).toContain('?q=x');
    expect(mapStopsEmbedUrl([])).toBe('');
  });
});
