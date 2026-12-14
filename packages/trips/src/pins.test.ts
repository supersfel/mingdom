import { describe, expect, it } from 'vitest';
import { mapPins, shortName } from './pins.ts';
import type { Place } from './places.ts';

const place = (
  id: string,
  coord?: { lat: number; lng: number },
  category: Place['category'] = 'sight',
) =>
  ({
    id,
    name: id,
    ja: id,
    area: 'nagoya',
    category,
    blurb: '',
    map: id,
    sources: [],
    checked: '2026-12-03',
    ...(coord ? { coord: { ...coord, source: 'https://ja.wikipedia.org/wiki/x' } } : {}),
  }) as Place;

describe('mapPins', () => {
  it('turns places with a cited coordinate into pins, marking the picked ones', () => {
    const { pins, missing } = mapPins(
      [
        place('a', { lat: 35.1, lng: 136.9 }),
        place('b'),
        place('c', { lat: 35.8, lng: 137.2 }, 'onsen'),
      ],
      ['c'],
    );
    expect(pins).toEqual([
      {
        id: 'a',
        name: 'a',
        lat: 35.1,
        lng: 136.9,
        category: 'sight',
        picked: false,
        label: 'a',
        strong: false,
      },
      {
        id: 'c',
        name: 'c',
        lat: 35.8,
        lng: 137.2,
        category: 'onsen',
        picked: true,
        label: 'c',
        strong: true,
      },
    ]);
    expect(missing).toBe(1);
  });

  it('draws picked pins last so they sit on top', () => {
    const { pins } = mapPins(
      [
        place('a', { lat: 1, lng: 1 }),
        place('b', { lat: 2, lng: 2 }),
        place('c', { lat: 3, lng: 3 }),
      ],
      ['a'],
    );
    expect(pins.map((p) => p.id)).toEqual(['b', 'c', 'a']);
  });

  it('gives bounds that fit every pin, or none when there are no pins', () => {
    expect(
      mapPins([place('a', { lat: 35.1, lng: 137.2 }), place('b', { lat: 35.8, lng: 136.9 })], [])
        .bounds,
    ).toEqual([
      [35.1, 136.9],
      [35.8, 137.2],
    ]);
    expect(mapPins([place('a')], []).bounds).toBeNull();
  });
});

describe('stay pins (사용자 2026-12-11 "숙소 찾을 때 도움될 듯")', () => {
  it('adds hotels as 🏨 pins inside the bounds, the chosen one marked', () => {
    const { pins, bounds } = mapPins(
      [place('a', { lat: 35.1, lng: 136.9 })],
      [],
      [
        { id: 'h1', name: '호텔', coord: { lat: 35.2, lng: 137.0 } },
        { id: 'h2', name: '좌표 없음' },
      ],
      'h1',
    );
    const hotel = pins.find((p) => p.id === 'h1')!;
    expect(hotel.category).toBe('stay');
    expect(hotel.picked).toBe(true);
    expect(pins.some((p) => p.id === 'h2')).toBe(false);
    // Framed on the hotels, not on every sight.
    expect(bounds).toEqual([
      [35.2, 137.0],
      [35.2, 137.0],
    ]);
  });
});

describe('shortName', () => {
  it('drops the explanation in brackets and keeps labels short', () => {
    expect(shortName('나고야성 (혼마루 궁전)')).toBe('나고야성');
    expect(shortName('미라이 타워 (나고야 TV탑)')).toBe('미라이 타워');
    expect(shortName('다이와 로이넷 호텔 나고야 다이코도리구치')).toBe('다이와 로이넷 호텔…');
  });
});
