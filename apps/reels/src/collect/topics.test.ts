import { describe, expect, it } from 'vitest';
import type { Post } from './parse.ts';
import { debates, debateScore, keywords, rankTopics, talkedAbout } from './topics.ts';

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

describe('debateScore', () => {
  it('finds titles that ask people to take a side', () => {
    for (const t of [
      '부먹 vs 찍먹',
      '이거 제가 예민한 건가요?',
      '더치페이 호불호 갈리네',
      '여러분이라면 어떻게 하실래요',
      '신혼집 반반 이게 맞나요',
      '회식 2차 강요 선 넘은 거 아님?',
    ])
      expect(debateScore(t), t).toBeGreaterThan(0);
  });
  it('gives nothing to plain news or jokes', () => {
    for (const t of ['서울 첫눈 예보 주말', '고양이 귀여운 짤 모음', '오늘 점심 메뉴'])
      expect(debateScore(t), t).toBe(0);
  });
  it('stays between 0 and 1 and grows with more signals', () => {
    expect(debateScore('이거 맞나요? 호불호 vs 논쟁')).toBeLessThanOrEqual(1);
    expect(debateScore('이거 맞나요? 호불호 갈림')).toBeGreaterThan(debateScore('이거 맞나요'));
  });
});

describe('debates', () => {
  it('lists today’s arguable posts from any one site, strongest first, without avoided words', () => {
    const list = debates(
      [
        post('클리앙', '서울 첫눈 예보', 900),
        post('루리웹', '축의금 5만원 vs 10만원', 30),
        post('보배드림', '주차 이렇게 하면 민폐인가요? 의견 갈림', 50),
        post('클리앙', '대통령 발언 논쟁', 999),
      ],
      { avoid: ['대통령'] },
    );
    expect(list.map((p) => p.title)).toEqual([
      '주차 이렇게 하면 민폐인가요? 의견 갈림',
      '축의금 5만원 vs 10만원',
    ]);
  });
});

describe('rankTopics with debate', () => {
  it('lifts a topic people argue about above an equally hot plain one', () => {
    const t = rankTopics([
      post('루리웹', '첫눈 소식', 10),
      post('클리앙', '첫눈 사진', 10),
      post('루리웹', '축의금 호불호', 10),
      post('클리앙', '축의금 어떻게 생각해요?', 10),
    ]);
    expect(t[0]?.keyword).toBe('축의금');
    expect(t[0]?.debate).toBeGreaterThan(0);
  });
});

describe('debateScore on real titles (2026-12-07 hot lists)', () => {
  it('catches SNS fights, family and work conflicts', () => {
    for (const t of [
      '쓰레드 댓글 3,400개로 불타는 강남맘 글',
      '성매매 업소를 갔었냐는 장모님과 처남의 질문',
      '레벨 스케일링이 있는 게임의 단점.x',
      '신입이 칼퇴하는데 상사가 한마디 함',
    ])
      expect(debateScore(t), t).toBeGreaterThan(0);
  });
});

describe('talkedAbout (#294: where people are arguing right now)', () => {
  const p = (title: string, comments: number | undefined, source = 'a') => ({
    source,
    title,
    url: `https://x/${title}`,
    score: 0,
    ...(comments === undefined ? {} : { comments }),
  });
  it('ranks by comments (relative to each site), debate wording breaking ties, skipping avoided words', () => {
    const got = talkedAbout(
      [
        p('조용한 글', 2),
        p('축의금 5만원 vs 10만원', 40),
        p('회식 강제 참석 맞나요?', 40),
        p('선거 얘기', 90),
        p('댓글 수 모름', undefined),
        p('다른 사이트 인기글', 8, 'b'),
      ],
      { avoid: ['선거'], limit: 3 },
    ).map((x) => x.title);
    expect(got).toEqual(['축의금 5만원 vs 10만원', '회식 강제 참석 맞나요?', '다른 사이트 인기글']);
  });
});
