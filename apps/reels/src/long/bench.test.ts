import { describe, expect, it } from 'vitest';
import { chapters, isoSeconds, summarize, titleTraits, type BenchVideo } from './bench.ts';

describe('benchmarking popular knowledge videos (#776)', () => {
  it('reads ISO durations', () => {
    expect(isoSeconds('PT17M53S')).toBe(17 * 60 + 53);
    expect(isoSeconds('PT1H2M')).toBe(3720);
    expect(isoSeconds('PT45S')).toBe(45);
  });
  it('finds chapter time stamps in a description', () => {
    const d = '설명\n00:00 영국의 사슴고기 맛 비교\n01:16 뿔 대신 송곳니\n1:02:41 끝\n참고 자료';
    expect(chapters(d)).toEqual([
      { at: 0, title: '영국의 사슴고기 맛 비교' },
      { at: 76, title: '뿔 대신 송곳니' },
      { at: 3761, title: '끝' },
    ]);
  });
  it('tags title patterns', () => {
    expect(titleTraits('사슴고기는 고급 요리인데, 고라니는 왜 아무도 안 먹을까')).toEqual(
      expect.arrayContaining(['왜', '대비']),
    );
    expect(titleTraits('지구에서 가장 많은 동물, 크릴을 사람이 먹지 못하는 이유')).toEqual(
      expect.arrayContaining(['이유', '최상급']),
    );
    expect(titleTraits('먹지도, 마시지도 않는 6개월, 곰의 겨울잠')).toContain('숫자');
  });
  it('summarizes: median length, chapters, views per subscriber, top traits', () => {
    const v = (views: number, subs: number, sec: number, title: string): BenchVideo => ({
      id: title,
      title,
      channel: 'c',
      views,
      subs,
      seconds: sec,
      publishedAt: '2026-12-01',
      chapters: 8,
    });
    const s = summarize([
      v(1_000_000, 2000, 1000, '왜 그럴까'),
      v(100_000, 2000, 1200, '그 이유'),
      v(50_000, 1000, 600, '왜 안 될까'),
    ]);
    expect(s.medianMinutes).toBe(1000 / 60);
    expect(s.medianChapters).toBe(8);
    expect(s.traits[0]).toEqual({ trait: '왜', share: 2 / 3 });
    expect(s.top[0]!.viewsPerSub).toBe(500);
  });
});
