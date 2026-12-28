import { describe, expect, it } from 'vitest';
import { odds, oddsLine } from './topic-odds.ts';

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
