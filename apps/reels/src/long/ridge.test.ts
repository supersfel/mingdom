import { describe, expect, it } from 'vitest';
import { checkLong, type LongScript } from './long.ts';
import { along, metres, ridgeCredits, ridgeError, ridgeLayout, tilePixel } from './ridge.ts';

const RIDGE = {
  kind: 'ridge',
  title: '영월에서 삼척까지, 땅의 높이',
  km: 70,
  heights: [200, 400, 900, 1200, 700, 300, 50, 20],
  ends: ['영월', '삼척'],
} as const;
const script = (chart: unknown) =>
  ({
    title: '제목',
    hook: '첫 줄',
    sources: [],
    chapters: [{ title: '장', lines: [{ say: '말', image: 'File:A.jpg', chart }] }],
  }) as unknown as LongScript;

describe('heights along a road (#1168)', () => {
  it('walks the line in even steps, ends included', () => {
    // A long and a short piece: points by distance, not one per corner.
    const { points, km } = along(
      [
        [128, 37],
        [128.3, 37],
        [128.4, 37],
      ],
      5,
    );
    expect(points.map((p) => Math.round(p[0] * 1000) / 1000)).toEqual([
      128, 128.1, 128.2, 128.3, 128.4,
    ]);
    // 0.4 degrees of longitude at 37 north.
    expect(km).toBeCloseTo(35.5, 0);
  });
  it('finds the pixel of a place on the height tiles', () => {
    expect(tilePixel(0, 0, 1)).toEqual({ x: 1, y: 1, px: 0, py: 0 });
    const t = tilePixel(128.46, 37.18, 11);
    expect([t.x, t.y]).toEqual([1754, 795]);
    expect(Math.max(t.px, t.py)).toBeLessThan(256);
  });
  it('reads metres from a pixel', () => {
    expect(metres(128, 0, 0)).toBe(0);
    expect(metres(132, 10, 128)).toBe(1034.5);
  });
});

describe('the cut-open mountains', () => {
  it('keeps the peak and both ends inside the picture, the peak highest', () => {
    const { land, road, peak } = ridgeLayout(RIDGE.heights, 1600, 480);
    expect(land).toHaveLength(8);
    expect(land[0]!.x).toBe(0);
    expect(land.at(-1)!.x).toBe(1600);
    for (const p of land) {
      // Room above for the name of the peak, and ground below the lowest place.
      expect(p.y).toBeGreaterThanOrEqual(70);
      expect(p.y).toBeLessThanOrEqual(480 - 20);
    }
    expect(peak).toMatchObject({
      metres: 1200,
      x: land[3]!.x,
      y: Math.min(...land.map((p) => p.y)),
    });
    // The road leaves and arrives on the ground.
    expect(road[0].y).toBeCloseTo(land[0]!.y);
    expect(road[1].y).toBeCloseTo(land.at(-1)!.y);
  });
  it('draws flat land without dividing by zero', () => {
    for (const p of ridgeLayout([5, 5, 5, 5, 5, 5, 5, 5], 100, 480).land)
      expect(Number.isFinite(p.y)).toBe(true);
  });
  it('takes a title, a length, heights and two ends', () => {
    expect(ridgeError(RIDGE)).toBeNull();
    for (const bad of [
      {},
      { ...RIDGE, title: ' ' },
      { ...RIDGE, km: 0 },
      { ...RIDGE, km: Infinity },
      { ...RIDGE, heights: [1, 2, 3] },
      { ...RIDGE, heights: [...RIDGE.heights, '9'] },
      { ...RIDGE, heights: Array(201).fill(1) },
      { ...RIDGE, heights: [...RIDGE.heights, 9000] },
      { ...RIDGE, ends: ['영월'] },
      { ...RIDGE, ends: ['영월', '아홉 자가 넘는 이름'] },
    ])
      expect(ridgeError(bad)).toContain('ridge');
  });
  it('is one of the charts a script may use, and credits its heights only then', () => {
    expect(JSON.stringify(checkLong(script(RIDGE)))).not.toContain('chart');
    expect(JSON.stringify(checkLong(script({ kind: 'ridge' })))).toContain('ridge chart');
    expect(ridgeCredits(script(RIDGE)).join()).toContain('SRTM');
    expect(ridgeCredits(script({ kind: 'number', value: '1', label: '하나' }))).toEqual([]);
  });
});
