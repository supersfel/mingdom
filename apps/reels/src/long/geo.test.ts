import { describe, expect, it } from 'vitest';
import { boxOf, fitBox, moveShape, pathOf, ringsOf, sameArea, toXY, viewBox } from './geo.ts';

describe('region maps (#789)', () => {
  it('keeps the frame 16:9 in degrees, padding the narrow side', () => {
    const b = fitBox([
      [113, -35],
      [123, -20],
    ]);
    expect((b.east - b.west) / (b.north - b.south)).toBeCloseTo(16 / 9, 5);
    expect(b.west).toBeLessThan(113);
    expect(b.north).toBeGreaterThan(-20);
  });
  it('a view is a center and a width in degrees', () => {
    expect(viewBox({ lat: 0, lon: 10, span: 16 })).toEqual({
      west: 2,
      east: 18,
      south: -4.5,
      north: 4.5,
    });
  });
  it('projects corners to the frame corners', () => {
    const b = { west: 0, east: 16, south: 0, north: 9 };
    expect(toXY(b, 0, 9, 1920, 1080)).toEqual({ x: 0, y: 0 });
    expect(toXY(b, 16, 0, 1920, 1080)).toEqual({ x: 1920, y: 1080 });
  });
  it('turns polygons into one SVG path, dropping points closer than a pixel or two', () => {
    const b = { west: 0, east: 16, south: 0, north: 9 };
    const d = pathOf(
      b,
      [
        [
          [0, 0],
          [8, 0],
          [8.001, 0],
          [8, 9],
          [0, 0],
        ],
      ],
      1920,
      1080,
    );
    expect(d).toBe('M0 1080L960 1080L960 0Z');
  });
  it('drops specks whose outlines would merge into a white blob, but never the biggest ring (#798)', () => {
    const b = { west: 0, east: 16, south: 0, north: 9 };
    const square = (at: number, size: number): [number, number][] => [
      [at, 0],
      [at + size, 0],
      [at + size, size],
      [at, size],
      [at, 0],
    ];
    const paths = (rings: [number, number][][]) =>
      pathOf(b, rings, 1920, 1080).split('Z').length - 1;
    // 120 px per degree: a mainland, an island of 24 px and a rock of 6 px.
    expect(paths([square(0, 4), square(6, 0.2), square(8, 0.05)])).toBe(2);
    // A tiny country seen from far away is still there.
    expect(paths([square(8, 0.05)])).toBe(1);
  });
  it('reads Polygon and MultiPolygon outer rings', () => {
    expect(
      ringsOf({
        type: 'Polygon',
        coordinates: [
          [
            [0, 0],
            [1, 0],
            [0, 1],
          ],
          [[0.1, 0.1]],
        ],
      }),
    ).toHaveLength(1);
    expect(
      ringsOf({
        type: 'MultiPolygon',
        coordinates: [
          [
            [
              [0, 0],
              [1, 0],
              [0, 1],
            ],
          ],
          [
            [
              [5, 5],
              [6, 5],
              [5, 6],
            ],
          ],
        ],
      }),
    ).toHaveLength(2);
  });
  it('moves a shape keeping its real size (east-west stretches with latitude)', () => {
    const rings = [
      [
        [127, 37],
        [128, 37],
        [127, 38],
      ],
    ] as [number, number][][];
    const moved = moveShape(rings, [-25, 120]);
    const b = boxOf(moved);
    expect(b.north - b.south).toBeCloseTo(1, 5);
    const k = Math.cos((37.5 * Math.PI) / 180) / Math.cos((25 * Math.PI) / 180);
    expect(b.east - b.west).toBeCloseTo(k, 2);
    expect((b.north + b.south) / 2).toBeCloseTo(-25, 5);
  });
});

import { checkLong, SAMPLE_LONG } from './long.ts';

describe('area names (#798)', () => {
  it('matches a name served with its UTF-8 read as Latin-1', () => {
    expect(sameArea('Regi\u00c3\u00b3n de Ays\u00c3\u00a9n', 'Región de Aysén')).toBe(true);
  });

  it('matches plain and correctly accented names, whatever the case', () => {
    expect(sameArea('Western Australia', 'western australia')).toBe(true);
    expect(sameArea('Ömnögovi', 'ömnögovi')).toBe(true);
    expect(sameArea('Ömnögovi', 'Dornogovi')).toBe(false);
  });
});

describe('region chart in a script (#789)', () => {
  const withChart = (chart: unknown) => {
    const s = structuredClone(SAMPLE_LONG);
    s.chapters[0]!.lines[0] = { say: '가'.repeat(40), chart } as never;
    return checkLong(s).filter((e) => e.startsWith('1장 1줄'));
  };
  it('is a picture by itself: no photo needed', () => {
    expect(
      withChart({
        kind: 'region',
        areas: ['AUS:Western Australia'],
        korea: { lat: -26, lon: 121 },
      }),
    ).toEqual([]);
    expect(
      withChart({ kind: 'region', view: { lat: 36, lon: 128, span: 10 }, label: '한반도' }),
    ).toEqual([]);
  });
  it('needs somewhere to look and well-formed areas', () => {
    expect(withChart({ kind: 'region' }).join()).toContain('지역 지도');
    expect(withChart({ kind: 'region', areas: ['Australia'] }).join()).toContain('지역 지도');
  });
});
