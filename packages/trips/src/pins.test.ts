import { describe, expect, it } from 'vitest';
import { mapPins } from './pins.ts';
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
      { id: 'a', name: 'a', lat: 35.1, lng: 136.9, category: 'sight', picked: false },
      { id: 'c', name: 'c', lat: 35.8, lng: 137.2, category: 'onsen', picked: true },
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
