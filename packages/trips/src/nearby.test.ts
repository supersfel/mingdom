import { describe, expect, it } from 'vitest';
import { nearby } from './nearby.ts';
import type { Place } from './places.ts';

const place = (id: string, lat: number, extra: Partial<Place> = {}): Place => ({
  id,
  name: id,
  ja: id,
  area: 'nagoya',
  category: 'sight',
  blurb: '',
  map: id,
  checked: '2026-12-10',
  sources: [],
  coord: { lat, lng: 136.9, source: 't' },
  hours: '9:00–17:00',
  ...extra,
});
const here = { lat: 35.17, lng: 136.9 };
const date = '2027-01-15'; // Friday

describe('nearby (사용자 2026-12-10 "지금 위치 기반으로 가깝고 갈 만한 곳")', () => {
  it('orders by time to get there and says how', () => {
    const out = nearby([place('far', 35.12), place('close', 35.173)], here, date, 10 * 60);
    expect(out.map((n) => n.place.id)).toEqual(['close', 'far']);
    expect(out[0]!.mode).toBe('walk');
    expect(out[1]!.mode).toBe('transit');
  });
  it('leaves out places closed today or already closed for the day', () => {
    const out = nearby(
      [
        place('closedFri', 35.171, { closedWeekdays: [5] }),
        place('shutAt17', 35.171),
        place('lateNight', 35.172, { hours: '17:00–24:00' }),
      ],
      here,
      date,
      18 * 60,
    );
    expect(out.map((n) => n.place.id)).toEqual(['lateNight']);
    expect(out[0]!.open).toEqual({ now: true, until: 24 * 60 });
  });
  it('keeps a place that opens soon, and one with unknown hours', () => {
    const out = nearby(
      [
        place('opens', 35.171, { hours: '11:00–20:00' }),
        (({ hours: _h, ...rest }) => rest)(place('unknown', 35.171)) as Place,
      ],
      here,
      date,
      10 * 60 + 20,
    );
    expect(out.find((n) => n.place.id === 'opens')!.open).toEqual({ now: false, from: 11 * 60 });
    expect(out.find((n) => n.place.id === 'unknown')!.open).toBeNull();
  });
  it('skips places without a position and limits the list', () => {
    const many = Array.from({ length: 20 }, (_, i) => place(`p${i}`, 35.17 + i / 1000));
    const out = nearby(
      [...many, (({ coord: _c, ...rest }) => rest)(place('nopin', 35.17)) as Place],
      here,
      date,
      600,
      8,
    );
    expect(out).toHaveLength(8);
    expect(out.some((n) => n.place.id === 'nopin')).toBe(false);
  });
});
