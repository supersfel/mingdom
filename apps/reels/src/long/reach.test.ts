import { describe, expect, it } from 'vitest';
import { parseReach, reachLine } from '../../scripts/studio/reach-parse.mjs';

/** Studio's reach page as text, blank lines removed (2026-12-28, the sea episode). */
const SEA = `동영상 통계
주요 측정항목
썸네일 노출수
1,229
2026. 12. 26. 1:37
조회수
51
60
썸네일 클릭률
4.4%
6.0%
노출수가 시청 시간에 미치는 영향
게시 이후
썸네일 노출수
186
썸네일 클릭률
5.4%
노출에서 발생한 유효 조회수
10
평균 시청 지속 시간
4:52
시청자가 이 동영상을 찾은 경로
‎⁨조회수⁩ • ⁨게시 이후⁩
탐색 기능
80.4%
채널 페이지
15.7%
외부 사이트 또는 앱
‎⁨조회수⁩ • ⁨게시 이후⁩
데이터 불충분`;

describe('reading Studio reach (#916)', () => {
  it('takes the totals, not the chart axes or the later funnel', () => {
    expect(parseReach(SEA)).toEqual({
      impressions: 1229,
      views: 51,
      ctr: 4.4,
      clicked: 10,
      watched: '4:52',
      sources: [
        ['탐색 기능', 80.4],
        ['채널 페이지', 15.7],
      ],
    });
  });
  it('leaves out what Studio does not show yet', () => {
    const r = parseReach('썸네일 노출수\n0\n썸네일 클릭률\n—\n조회수\n0');
    expect(r).toMatchObject({ impressions: 0, ctr: null, clicked: null, sources: [] });
  });
  it('reads 1.2천 and 3.4만', () => {
    expect(parseReach('썸네일 노출수\n1.2천\n조회수\n3.4만')).toMatchObject({
      impressions: 1200,
      views: 34000,
    });
  });
  it('is null when the page is not a reach page', () => {
    expect(parseReach('오류가 발생했습니다')).toBeNull();
  });
  it('writes one line and warns while there are too few impressions to judge', () => {
    const line = reachLine('바다', parseReach(SEA)!);
    expect(line).toContain('노출 1,229 · 클릭률 4.4% · 조회 51');
    expect(line).toContain('탐색 기능 80.4%');
    expect(reachLine('바다', { ...parseReach(SEA)!, impressions: 229 })).toContain(
      '판단하기 일러요',
    );
    expect(line).not.toContain('판단하기 일러요');
  });
});
