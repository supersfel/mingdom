import { describe, expect, it } from 'vitest';
import { curveReport, rankCorrelation, shape, type CurveVideo } from './curve.ts';

/** 100 points like YouTube Analytics gives: [elapsed ratio, watch ratio, relative retention]. */
const curve = (at: (ratio: number) => number, rel = 0.5) =>
  Array.from({ length: 100 }, (_, i) => [(i + 1) / 100, at((i + 1) / 100), rel]);
const falling = curve((r) => (r <= 0.06 ? 1.5 : r < 0.26 ? 1.2 : r <= 0.9 ? 0.9 : 0.6));
const video = (over: Partial<CurveVideo> = {}): CurveVideo => ({
  title: '한 사람',
  uploadedAt: '2026-12-25T00:00:00Z',
  engaged: 500,
  counted: 1000,
  rows: falling,
  ...over,
});
const CHANGE = { name: '앞 15초', at: '2026-12-27T03:00:00Z' };

describe('where viewers leave a Short (#932)', () => {
  it('measures the fall from 6% to 26%, the peers and the ending', () => {
    const s = shape(falling)!;
    expect(s.fall).toBeCloseTo(0.4);
    expect(s.peers).toBeCloseTo(0.5);
    expect(s.end).toBeCloseTo(0.6 / 0.9);
  });
  it('has no shape without a full curve', () => {
    expect(shape([])).toBeNull();
    expect(shape(falling.slice(0, 20))).toBeNull();
    expect(shape(curve(() => 0))).toBeNull();
  });
  it('compares the medians before and after a change once 5 are in', () => {
    const better = curve((r) => (r <= 0.06 ? 1.5 : 1.2));
    const after = Array.from({ length: 5 }, () =>
      video({ uploadedAt: '2026-12-27T03:09:00Z', rows: better }),
    );
    const r = curveReport([video(), ...after], [CHANGE]);
    expect(r).toContain('앞 15초: 전 1편 · 뒤 5편');
    expect(r).toContain('초반 감소 40% → 20%');
    expect(r).not.toContain('아직 판단하지 않아요');
  });
  it('does not judge a change with fewer than 5 videos after it', () => {
    const r = curveReport([video()], [CHANGE]);
    expect(r).toContain('뒤 0편');
    expect(r).toContain('아직 판단하지 않아요');
  });
  it('leaves out a video too few people were counted on', () => {
    const r = curveReport([video(), video({ title: '적은 편', counted: 93 })], [CHANGE]);
    expect(r).toContain('적은 편');
    expect(r).toContain('표본이 적어 비교에서 뺐어요');
    expect(r).toContain('전 1편');
  });
  it('says when the analytics are not in yet', () => {
    const r = curveReport([video({ rows: [], counted: undefined, engaged: undefined })], [CHANGE]);
    expect(r).toContain('분석 전 1편');
    expect(r).not.toContain('NaN');
  });

  describe('which number goes with the views (#1129)', () => {
    /** Loses `fall` of its viewers between 6% and 26%, and got `views`. */
    const seen = (fall: number, views: number) =>
      video({ views, rows: curve((r) => (r <= 0.06 ? 1 : 1 - fall)) });
    const falling = (n: number) =>
      Array.from({ length: n }, (_, i) => seen(0.2 + i / 50, 2000 - i * 100));
    it('says so when the videos that lose fewer people early get more views', () => {
      const r = curveReport(falling(10), []);
      expect(r).toContain('조회와의 순위 상관 (10편)');
      expect(r).toContain('초반 감소 -1.00');
      // Everyone stayed equally often, so that number has nothing to rank.
      expect(r).toContain('본 비율 없음');
    });
    it('stays quiet with too few videos to rank', () => {
      expect(curveReport(falling(9), [])).not.toContain('순위 상관');
    });
    it('ranks ties in the middle and ignores how far apart the values are', () => {
      expect(rankCorrelation([1, 2, 2, 900], [1, 5, 5, 6])).toBeCloseTo(1);
      expect(rankCorrelation([1, 2, 3], [3, 2, 1])).toBeCloseTo(-1);
      expect(rankCorrelation([1, 1, 1], [3, 2, 1])).toBeNull();
    });
  });
});
