import { describe, expect, it } from 'vitest';
import { censusText, examples, isHistory, odds, oddsLine, sameChannel } from './topic-odds.ts';

const v = (channelId: string, title: string, views: number) => ({ channelId, title, views });

describe('odds (#971)', () => {
  const all = [
    v('a', '김춘추 이야기', 500),
    v('a', '김춘추와 토끼', 20_000),
    v('b', '김춘추', 900),
    v('b', '다른 이야기', 100),
  ];
  it('counts every upload on the subject, not only the ones that did well', () => {
    expect(odds(all, '김춘추')).toEqual({ count: 3, channels: 2, median: 900, hits: 1 });
  });
  it('gives the rest of the same channels as the baseline', () => {
    expect(odds(all, ['김춘추'], true)).toEqual({ count: 1, channels: 1, median: 100, hits: 0 });
  });
  it('says when there is nothing or too little to judge', () => {
    expect(oddsLine('없음', odds(all, '없음'))).toBe('없음: 0편');
    expect(oddsLine('김춘추', odds(all, '김춘추'))).toBe(
      '김춘추: 3편(2채널) · 중앙값 900회 · 1만 회 넘음 33% (편이 적어 참고만)',
    );
  });
});

describe('isHistory (#971)', () => {
  it('keeps the kind of video we make', () => {
    expect(isHistory('[신의 구슬 5회 예고] 고개를 지킨 사람들｜1258년 박달재 실제 기록')).toBe(
      true,
    );
    expect(isHistory('노비 출신 김준이 주인 최의를 벤 날 | 역사 인물')).toBe(true);
  });
  it('drops scene clips, reviews and reactions, which we cannot make', () => {
    expect(isHistory('군기 빠진 야별초, 단체 MT 현장 #신의구슬 #JTBC')).toBe(false);
    expect(isHistory('신의구슬 5화 리뷰: 가짜 보주 뒤에 숨겨진 진실, 실제 역사')).toBe(false);
    expect(isHistory('신의 구슬 해외반응, 고려 역사까지 찾아본다')).toBe(false);
  });
});

describe('sameChannel (#971)', () => {
  const two = (c: string, on: number, off: number) => [
    v(c, '문무 하나', on),
    v(c, '문무 둘', on),
    v(c, '하나', off),
    v(c, '둘', off),
  ];
  it('counts channels where the word did better and worse', () => {
    const all = [...two('a', 900, 100), ...two('b', 50, 100), ...two('c', 80, 10)];
    expect(sameChannel(all, '문무')).toEqual({ up: 2, down: 1 });
  });
  it('skips channels with fewer than two on either side', () => {
    expect(sameChannel([v('a', '문무', 900), v('a', '하나', 1), v('a', '둘', 1)], '문무')).toEqual({
      up: 0,
      down: 0,
    });
  });
});

describe('examples (#1008): a word can mean something else, so show what was counted', () => {
  const all = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => v('a', `정전 ${n}`, n * 100));
  it('gives the most watched titles and the ones around the median', () => {
    const { top, middle } = examples([...all, v('a', '다른 이야기', 9_999)], '정전');
    expect(top.map((x) => x.views)).toEqual([900, 800, 700]);
    expect(middle.map((x) => x.views)).toEqual([600, 500, 400]);
  });
  it('never lists a video twice when there are few', () => {
    const { top, middle } = examples(all.slice(0, 4), '정전');
    expect(top.map((x) => x.views)).toEqual([400, 300, 200]);
    expect(middle.map((x) => x.views)).toEqual([100]);
  });
  it('is empty when nothing matched', () => {
    expect(examples(all, '없음')).toEqual({ top: [], middle: [] });
  });
});

describe('censusText', () => {
  const row = (title: string, views: number) => ({
    channelId: 'a',
    title,
    views,
    day: '2026-12-21',
    minutes: 18,
    id: `id${views}`,
  });
  it('lists every video, best first, and names the worst one in the head line', () => {
    const text = censusText('밤섬 채널', '1260', [row('낮은 편', 40), row('큰 편', 1_208_133)]);
    expect(text.split('\n')).toEqual([
      '## 밤섬 채널: 2편(1채널) · 중앙값 604,087회 · 1만 회 넘음 50% (편이 적어 참고만) · 구독 1260 · 가장 낮은 편 40회',
      '1208133 | 2026-12-21 | 18분 | 큰 편 | id1208133',
      '40 | 2026-12-21 | 18분 | 낮은 편 | id40',
    ]);
  });
  it('says so when a channel has no long videos', () => {
    expect(censusText('쇼츠 채널', '4', [])).toBe('## 쇼츠 채널: 0편 · 구독 4');
  });
});
