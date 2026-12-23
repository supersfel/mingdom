import { describe, expect, it } from 'vitest';
import { analyzeVideos, parseDecide, yppGates, yppProgress, type VideoPerf } from './ops.ts';

/** Shorts "views" count every start; only engaged views count for money (#749). */
const v = (id: string, views: number, engaged?: number): VideoPerf => ({
  id,
  tag: `reels/${id}`,
  title: id,
  format: 'story',
  publishedAt: '2026-12-10',
  ageDays: 9,
  views,
  likes: 0,
  comments: 0,
  shares: 0,
  avgViewPct: 75,
  avgViewSec: 15,
  subsGained: 0,
  ...(engaged === undefined ? {} : { engaged }),
});

describe('engaged views', () => {
  it('says when most viewers swipe the first frame away', () => {
    const found = (e?: number) =>
      analyzeVideos(['a', 'b', 'c', 'd', 'e'].map((id) => v(id, 1000, e))).findings.join();
    expect(found(150)).toMatch(/15%.*첫 화면/);
    expect(found(600)).not.toMatch(/첫 화면에서/);
    expect(found()).not.toMatch(/첫 화면에서/);
  });
  it('measures monetization with engaged views when known', () => {
    const m = {
      date: '2026-12-23',
      subs: 2,
      uploads90: 38,
      views90: 17000,
      engaged90: 3000,
      watchHours365: 0,
      pace: { subsPerDay: 0, viewsPerDay: 1000, hoursPerDay: 0 },
    };
    const gate = yppGates('2026-12-23')[1]!;
    expect(yppProgress(m, gate).views).toBeCloseTo(3000 / 10_000_000);
  });
  it('accepts the new format in a decision', () => {
    const d = parseDecide(['--formats', 'life=1', '--decision', 'x', '--why', 'y']);
    expect(d.formats?.life).toBe(1);
  });
});
