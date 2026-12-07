import { describe, expect, it } from 'vitest';
import type { Post } from './parse.ts';
import { keywords, rankTopics } from './topics.ts';

const post = (source: string, title: string, score = 10, related: string[] = []): Post => ({
  source,
  title,
  url: `https://x/${encodeURIComponent(title)}`,
  score,
  ...(related.length ? { related } : {}),
});

describe('keywords', () => {
  it('keeps meaningful words and drops particles, brackets and filler', () => {
    expect(keywords('[유머] 지하철에서 백팩을 앞으로 메는 게 맞나요?')).toEqual([
      '지하철',
      '백팩',
      '앞으로',
      '메는',
    ]);
  });
  it('drops one-letter words and numbers alone', () => {
    expect(keywords('오늘 3 첫눈 와')).toEqual(['첫눈']);
  });
  it('drops words that fit any story (한국, 드라마, vs)', () => {
    expect(keywords('한국 드라마 여기서 vs 결국 이번 정체 공개')).toEqual(['정체']);
  });
  it('keeps English words in lower case', () => {
    expect(keywords('iPhone 신상 출시')).toEqual(['iphone', '신상', '출시']);
  });
});

describe('rankTopics', () => {
  const posts: Post[] = [
    post('루리웹', '지하철 백팩 논쟁 또 시작', 40),
    post('클리앙', '출근길 지하철 백팩 앞으로 메세요', 18),
    post('보배드림', '지하철 백팩 빌런 만남', 87),
    post('루리웹', '첫눈 언제 오냐', 5),
    post('구글 트렌드', '첫눈', 20000, ['서울 첫눈 예보 주말']),
    post('클리앙', '혼자만 아는 얘기', 300),
  ];

  it('puts a word seen in more places first and lists where it was seen', () => {
    const [top, second] = rankTopics(posts);
    expect(top!.keyword).toBe('지하철');
    expect(top!.sources).toEqual(['루리웹', '클리앙', '보배드림']);
    expect(top!.posts).toHaveLength(3);
    expect(second!.keyword).toBe('첫눈');
    expect(second!.sources).toEqual(['루리웹', '구글 트렌드']);
  });

  it('folds words that always come together into one topic (지하철 + 백팩)', () => {
    const list = rankTopics(posts);
    expect(list.map((t) => t.keyword)).not.toContain('백팩');
    expect(list[0]!.also).toContain('백팩');
  });

  it('leaves out a word found in only one place', () => {
    expect(rankTopics(posts).map((t) => t.keyword)).not.toContain('혼자만');
  });

  it('counts a search trend’s news headlines as part of the trend', () => {
    const list = rankTopics([
      post('구글 트렌드', '국민연금공단', 1000, ['직장인 연금 0원 날벼락']),
      post('루리웹', '연금 0원 실화냐', 30),
    ]);
    expect(list[0]!.keyword).toBe('연금');
  });

  it('skips topics with words the user wants to avoid', () => {
    const list = rankTopics(posts, { avoid: ['백팩'] });
    expect(list.map((t) => t.keyword)).not.toContain('지하철');
  });

  it('gives a heat from 0 to 100 that grows with places and likes', () => {
    const [top, second] = rankTopics(posts);
    expect(top!.heat).toBeGreaterThan(second!.heat);
    expect(top!.heat).toBeLessThanOrEqual(100);
    expect(second!.heat).toBeGreaterThan(0);
  });
});
