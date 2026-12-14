import { describe, expect, it } from 'vitest';
import { stayReach, toKml } from './stay-reach.ts';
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

describe('toKml', () => {
  it('writes one escaped placemark per pin, lng before lat', () => {
    const kml = toKml('나고야 & 숙소', [
      { name: 'A<B', lat: 35.1, lng: 136.9, folder: '숙소', note: '1박' },
      { name: '성', lat: 35.2, lng: 136.8, folder: '후보' },
    ]);
    expect(kml).toContain('<name>나고야 &amp; 숙소</name>');
    expect(kml).toContain('<name>A&lt;B</name>');
    expect(kml).toContain('<coordinates>136.9,35.1,0</coordinates>');
    expect(kml.match(/<Folder>/g)).toHaveLength(2);
  });
});
