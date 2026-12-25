import { describe, expect, it } from 'vitest';
import { cutsOf, MAX_STILL, mapView } from './cuts.ts';
import { checkLong, shotsOf, type LongLine, type LongScript } from './long.ts';

const line = (image: string, extra: Partial<LongLine> = {}): LongLine => ({
  say: '가'.repeat(60),
  image: `File:${image}.jpg`,
  ...extra,
});
const cut = (image: string, where?: string) => ({
  image: `File:${image}.jpg`,
  ...(where && { where }),
});
const script = (lines: LongLine[]): LongScript => ({
  title: '제목',
  hook: '첫 문장',
  chapters: [{ title: '하나', lines }],
  sources: [],
});
const clips = [
  { key: 'hook', start: 0 },
  { key: 'c0', start: 3 },
  { key: 'c0l0', start: 5 },
  { key: 'c0l1', start: 9 },
];

describe('several pictures in one line', () => {
  const s = script([line('A', { cuts: [cut('B', '알래스카')] }), line('B'), line('C')]);
  const shot = { line: 'c0l0', from: 'hook', part: 0, parts: 2, kind: 'photo' };
  it('are shots of their own, and the last one runs on into the next line', () => {
    expect(shotsOf(s)).toEqual([
      { ...shot, key: 'c0l0', image: 'File:A.jpg' },
      { ...shot, key: 'c0l0s1', part: 1, image: 'File:B.jpg', where: '알래스카' },
      {
        key: 'c0l2',
        line: 'c0l2',
        from: 'c0l2',
        part: 0,
        parts: 1,
        kind: 'photo',
        image: 'File:C.jpg',
      },
    ]);
  });
  it('may follow AI scenes', () => {
    const mixed = script([{ say: '가', shots: ['river', 'bear'], cuts: [cut('B')] }]);
    expect(shotsOf(mixed).map((x) => [x.key, x.kind, x.image])).toEqual([
      ['c0l0', 'scene', 'river'],
      ['c0l0s1', 'scene', 'bear'],
      ['c0l0s2', 'photo', 'File:B.jpg'],
    ]);
  });
  it('split the time of the line evenly', () => {
    const cuts = cutsOf(shotsOf(s), [...clips, { key: 'c0l2', start: 11 }], 13);
    const second = cuts.filter((c) => c.key === 'c0l0s1');
    expect(second[0]).toMatchObject({ start: 7 });
    expect(second.at(-1)).toMatchObject({ end: 11 });
    expect(cuts.at(-1)).toMatchObject({ key: 'c0l2', start: 11, end: 13 });
  });
  it('are checked like the main picture, and at most 4 fit', () => {
    const errs = (cuts: NonNullable<LongLine['cuts']>) =>
      checkLong(script([line('A', { cuts })])).join();
    expect(errs([{ image: 'https://x.example/a.jpg' }])).toContain('File:');
    expect(errs(Array.from({ length: 5 }, (_, i) => cut(`${i}`)))).toContain('4장');
    expect(errs('A' as never)).toContain('cuts');
    expect(errs([cut('B')])).not.toContain('1줄');
  });
});

describe('a picture that stays', () => {
  const cuts = cutsOf(shotsOf(script([line('A'), line('A')])), clips, 21);
  it('is reframed before it has been still for too long, with no gap', () => {
    expect(cuts.length).toBe(Math.ceil(21 / MAX_STILL));
    expect(cuts[0]!.start).toBe(0);
    expect(cuts.at(-1)!.end).toBe(21);
    cuts.forEach((c, i) => {
      expect(c.end - c.start).toBeLessThanOrEqual(MAX_STILL);
      if (i) expect(c.start).toBeCloseTo(cuts[i - 1]!.end);
      if (i) expect(c.view).not.toBe(cuts[i - 1]!.view);
    });
  });
});

describe('map', () => {
  const korea = { name: '양양', lat: 38, lon: 128.6 };
  const alaska = { name: '알래스카', lat: 58, lon: -160 };
  const inside = (p: { x: number; y: number }) =>
    p.x > 0 && p.x < 1920 && p.y > 0 && p.y < 1080 - 150;
  it('crosses the Pacific the short way, over the date line', () => {
    const v = mapView([korea, alaska], 1920, 1080);
    expect(v.points[1]!.x).toBeGreaterThan(v.points[0]!.x);
    expect(v.points[1]!.y).toBeLessThan(v.points[0]!.y);
    expect(v.points.every(inside)).toBe(true);
    const back = mapView([alaska, korea], 1920, 1080);
    expect(back.points[1]!.x).toBeLessThan(back.points[0]!.x);
  });
  it('covers the whole frame, also for places close together or near a pole', () => {
    for (const stops of [
      [korea, { ...korea, lat: 38.1 }],
      [{ ...korea, lat: 88 }, alaska],
      [korea, { name: '노르웨이', lat: 60, lon: 5 }, alaska],
    ]) {
      const v = mapView(stops, 1920, 1080);
      expect(v.top).toBeLessThanOrEqual(0);
      expect(v.top + 180 * v.scale).toBeGreaterThanOrEqual(1080);
      expect(v.lefts.some((l) => l <= 0)).toBe(true);
      expect(Math.max(...v.lefts) + 360 * v.scale).toBeGreaterThanOrEqual(1920);
    }
  });
  it('needs 2 to 5 real places', () => {
    const errs = (stops: unknown) =>
      checkLong(script([line('A', { chart: { kind: 'map', stops } as never })])).join();
    expect(errs([korea, alaska])).not.toContain('지도');
    expect(errs([korea])).toContain('지도');
    expect(errs([korea, { name: '어디', lat: 120, lon: 0 }])).toContain('지도');
    expect(errs(undefined)).toContain('지도');
  });
});
