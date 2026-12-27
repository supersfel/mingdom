import { describe, expect, it } from 'vitest';
import { channelSummary, median, type BenchShort } from './shorts-bench.ts';

const NOW = Date.parse('2026-12-28T00:00:00Z');
const short = (views: number, extra: Partial<BenchShort> = {}): BenchShort => ({
  id: String(views),
  title: `${views}회`,
  channelId: 'c',
  channel: '채널',
  views,
  seconds: 61,
  publishedAt: '2026-12-20T00:00:00Z',
  ...extra,
});

describe('channelSummary (#937)', () => {
  it('is not fooled by one video that took off', () => {
    const s = channelSummary(
      '채널',
      100,
      [900, 72_000, 800, 1000, 950].map((v) => short(v)),
      NOW,
    );
    expect(s).toMatchObject({ median: 950, count: 5, subs: 100 });
    expect(s.best[0]!.views).toBe(72_000);
  });
  it('leaves out long videos and ones still being handed out', () => {
    const uploads = [
      short(1000),
      short(9_000_000, { seconds: 600 }),
      short(3, { publishedAt: '2026-12-27T12:00:00Z' }),
    ];
    expect(channelSummary('채널', 1, uploads, NOW)).toMatchObject({ median: 1000, count: 1 });
  });
  it('never lists a video as best and worst', () => {
    const s = channelSummary(
      '채널',
      1,
      [1, 2, 3, 4, 5, 6].map((v) => short(v)),
      NOW,
    );
    expect(s.best.map((v) => v.views)).toEqual([6, 5, 4, 3, 2]);
    expect(s.worst.map((v) => v.views)).toEqual([1]);
  });
  it('copes with nothing', () => {
    expect(median([])).toBe(0);
    expect(channelSummary('채널', 0, [], NOW)).toMatchObject({ median: 0, best: [], worst: [] });
  });
});
