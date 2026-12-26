import { describe, expect, it } from 'vitest';
import { episodeLinks, episodeReport, publishedAt, watchedAt } from './stats.ts';

const NOW = Date.parse('2026-12-28T05:15:00Z');
const base = {
  name: '20261226-sea',
  now: NOW,
  long: { views: 6, at: NOW - 60 * 3600_000 },
  teaser: { views: 1184, at: NOW - 48 * 3600_000 },
  watch: null,
  sources: [],
};
const watch = { views: 240, pct: 40, seconds: 216, at30: 0.71 };

describe('reading how a long video does (#883)', () => {
  it('finds the video and its teaser in the notes', () => {
    const notes = '업로드: https://youtu.be/abc_-1\n예고: https://youtu.be/xyz\n\n# 바다';
    expect(episodeLinks(notes)).toEqual({ long: 'abc_-1', teaser: 'xyz' });
    expect(episodeLinks('업로드: https://youtu.be/abc_-1\n')).toEqual({
      long: 'abc_-1',
      teaser: null,
    });
    expect(episodeLinks('# 아직')).toBeNull();
  });
  it('reads when each video went up', () => {
    const at = publishedAt([
      { contentDetails: { videoId: 'a', videoPublishedAt: '2026-12-26T00:00:00Z' } },
      { contentDetails: { videoId: 'b' } },
      null,
    ]);
    expect([...at]).toEqual([['a', Date.parse('2026-12-26T00:00:00Z')]]);
  });
  it('reads the share still watching at 30 seconds', () => {
    const rows = [
      [0.01, 1.1],
      [0.05, 0.8],
      [0.06, 0.7],
      [1, 0.2],
    ];
    // 540 s long: 30 s is at 5.6%.
    expect(watchedAt(rows, 540, 30)).toBe(0.7);
    expect(watchedAt([], 540, 30)).toBeNull();
    expect(watchedAt(rows, 0, 30)).toBeNull();
  });
  it('says the analytics are not in yet instead of showing 0', () => {
    const r = episodeReport(base);
    expect(r).toContain('롱폼 조회 6 (올린 지 60시간)');
    expect(r).toContain('예고 조회 1,184 (올린 지 48시간)');
    expect(r).toContain('분석은 아직 없음');
    expect(r).not.toContain('지속률 0');
  });
  it('shows retention and where viewers came from', () => {
    const r = episodeReport({
      ...base,
      long: { views: 250, at: base.long.at },
      watch,
      sources: [
        ['YT_SEARCH', 40],
        ['SHORTS', 180],
      ],
    });
    expect(r).toContain('평균 시청 지속률 40% (216초)');
    expect(r).toContain('30초 시점 71%');
    expect(r).toContain('유입: SHORTS 180 · YT_SEARCH 40');
    expect(r).not.toContain('판단하지 않아요');
  });
  it('warns when too few people watched to judge the retention', () => {
    expect(episodeReport({ ...base, watch: { ...watch, views: 6 } })).toContain('판단하지 않아요');
  });
  it('shows a video whose count or time is missing as unknown', () => {
    const r = episodeReport({ ...base, long: { views: null, at: null }, teaser: null });
    expect(r).toContain('롱폼 조회 모름');
    expect(r).not.toContain('예고');
  });
});
