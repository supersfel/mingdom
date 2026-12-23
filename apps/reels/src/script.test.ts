import { describe, expect, it } from 'vitest';
import { checkScript, estimateSeconds, SAMPLES } from './script.ts';

describe('reel script', () => {
  it('every sample script is valid', () => {
    for (const s of Object.values(SAMPLES)) expect(checkScript(s)).toEqual([]);
  });

  it('wants a short hook whose highlight is really in it', () => {
    const s = {
      ...SAMPLES.card,
      hook: {
        text: '이건 정말로 너무너무 길어서 첫 일초 안에 절대 못 읽는 훅 문장입니다',
        highlight: '없는 말',
      },
    };
    const errors = checkScript(s);
    expect(errors.some((e) => e.includes('훅'))).toBe(true);
    expect(errors.some((e) => e.includes('강조'))).toBe(true);
  });

  it('keeps a card reel to two to six comments (#313: comments carry the reel)', () => {
    expect(checkScript({ ...SAMPLES.card, reactions: [] }).join()).toMatch(/반응/);
    const r = (n: number) => Array.from({ length: n }, (_, i) => ({ text: `댓글 ${i}` }));
    expect(
      checkScript({ ...SAMPLES.card, lines: SAMPLES.card.lines.slice(0, 1), reactions: r(6) }),
    ).toEqual([]);
    expect(checkScript({ ...SAMPLES.card, reactions: r(7) }).join()).toMatch(/반응/);
  });

  it('wants two to four comments in a story too, and any comment can be a reply', () => {
    const reactions = [{ text: '맞는 말' }, { text: '그건 아니지', reply: true }];
    expect(checkScript({ ...SAMPLES.story, reactions })).toEqual([]);
    const { reactions: _none, ...bare } = SAMPLES.story;
    expect(checkScript(bare).join()).toMatch(/사연형은 반응 2~4개/);
    expect(
      checkScript({
        ...SAMPLES.story,
        reactions: [{ text: 'x', reply: 'yes' as unknown as boolean }],
      }).join(),
    ).toMatch(/반응/);
  });

  it('a top 3 has exactly ranks 1, 2, 3', () => {
    const s = SAMPLES.top3;
    expect(checkScript({ ...s, items: s.items?.slice(0, 2) }).join()).toMatch(/TOP3/);
  });

  it('keeps on-screen text short enough to read', () => {
    const s = {
      ...SAMPLES.story,
      lines: [
        {
          say: '짧게',
          show: '화면에 띄우기엔 너무나도 길고 긴 자막 문장이라서 두 줄을 넘깁니다 정말로',
        },
      ],
    };
    expect(checkScript(s).join()).toMatch(/화면 글자/);
  });

  it('wants picture search words short, in English (photos) or Japanese (いらすとや), never Korean', () => {
    const bad = { ...SAMPLES.card, hook: { ...SAMPLES.card.hook, pic: '지하철 출근길' } };
    expect(checkScript(bad).join()).toMatch(/그림 검색어/);
    const long = { ...SAMPLES.card, hook: { ...SAMPLES.card.hook, pic: 'x'.repeat(41) } };
    expect(checkScript(long).join()).toMatch(/그림 검색어/);
    const jp = { ...SAMPLES.card, hook: { ...SAMPLES.card.hook, pic: '満員電車' } };
    expect(checkScript(jp)).toEqual([]);
  });

  it('every photo sample asks for a photo on its first beat (toon reels draw their own, #545)', () => {
    for (const s of Object.values(SAMPLES))
      if (s.format !== 'toon') expect(s.hook.pic ?? s.hook.photo).toBeTruthy();
  });

  it('asks people to vote 1 or 2 in the issue and story samples', () => {
    expect(SAMPLES.card.vote).toBeDefined();
    expect(SAMPLES.story.vote).toBeDefined();
  });

  it('keeps vote choices short and different', () => {
    const v = { question: '어느 쪽?', a: '앞으로', b: '앞으로' };
    expect(checkScript({ ...SAMPLES.card, vote: v }).join()).toMatch(/투표/);
    const long = { question: '어느 쪽?', a: '아주아주아주아주 긴 선택지입니다', b: '짧게' };
    expect(checkScript({ ...SAMPLES.card, vote: long }).join()).toMatch(/투표/);
  });

  it('refuses numbered vote choices, the reel numbers them itself (#473)', () => {
    for (const a of ['1. 무조건 뗀다', '1) 뗀다', '①뗀다', '1번 뗀다', '1 뗀다']) {
      const v = { question: '어느 쪽?', a, b: '그냥 먹는다' };
      expect(checkScript({ ...SAMPLES.card, vote: v }).join(), a).toMatch(/번호/);
    }
    const ok = { question: '어느 쪽?', a: '10분 일찍 간다', b: '그냥 먹는다' };
    expect(checkScript({ ...SAMPLES.card, vote: ok }).join()).not.toMatch(/번호/);
  });

  it('wants the yellow word of a line to really be in that line', () => {
    const lines = [{ say: '요즘 출근길마다 싸움 나요', show: '출근길마다 싸움', mark: '없는말' }];
    expect(checkScript({ ...SAMPLES.card, lines }).join()).toMatch(/강조/);
  });

  it('lands between 15 and 50 seconds of talking', () => {
    expect(estimateSeconds(SAMPLES.card)).toBeGreaterThan(15);
    expect(estimateSeconds(SAMPLES.card)).toBeLessThan(50);
    const long = {
      ...SAMPLES.story,
      lines: Array.from({ length: 40 }, () => ({
        say: '아주 긴 문장을 계속 말하면 영상이 너무 길어져요 그러면 안 돼요',
      })),
    };
    expect(checkScript(long).join()).toMatch(/길이/);
  });

  it('rejects anything that is not a script', () => {
    expect(checkScript(null).length).toBeGreaterThan(0);
    expect(checkScript({ format: 'dance' }).length).toBeGreaterThan(0);
  });
});

describe('debate concept (#277)', () => {
  it('needs a 1 vs 2 vote in the issue and story formats', () => {
    const { vote: _c, ...card } = SAMPLES.card;
    const { vote: _s, ...story } = SAMPLES.story;
    expect(checkScript(card).join()).toMatch(/투표/);
    expect(checkScript(story).join()).toMatch(/투표/);
  });
  it('needs the vote and our own take in TOP3 too (#476)', () => {
    expect(checkScript(SAMPLES.top3)).toEqual([]);
    const { vote: _v, ...noVote } = SAMPLES.top3;
    const { take: _t, ...noTake } = SAMPLES.top3;
    expect(checkScript(noVote).join()).toMatch(/투표/);
    expect(checkScript(noTake).join()).toMatch(/내 생각/);
  });
});

describe('no stale topics in a script (#301)', () => {
  it('rejects a script whose title or hook is an old evergreen debate', () => {
    const s = { ...SAMPLES.card, title: '부먹 vs 찍먹 최종 결론', hook: { ...SAMPLES.card.hook } };
    expect(checkScript(s).join()).toMatch(/올드/);
  });
});

describe('post capture (#303)', () => {
  const post = {
    site: '82쿡',
    title: '시댁 김장 안 가면 이상한가요',
    summary: '올해 처음 김장에 빠지겠다고 했더니 시댁 분위기가 싸해졌대요',
    comments: 213,
  };
  it('accepts a post card with the site, its real title and our own summary', () => {
    expect(checkScript({ ...SAMPLES.card, post })).toEqual([]);
  });
  it('needs no summary, and an old one does not count toward the length (#558: not read out)', () => {
    const { summary: _s, ...bare } = post;
    expect(checkScript({ ...SAMPLES.card, post: bare })).toEqual([]);
    const withLong = { ...SAMPLES.card, post: { ...post, summary: '가'.repeat(70) } };
    expect(estimateSeconds(withLong)).toBe(estimateSeconds({ ...SAMPLES.card, post: bare }));
  });
  it('keeps it short and from a site we read', () => {
    expect(
      checkScript({ ...SAMPLES.card, post: { ...post, summary: '가'.repeat(90) } }).join(),
    ).toMatch(/본문 요약/);
    expect(checkScript({ ...SAMPLES.card, post: { ...post, site: '아무데나' } }).join()).toMatch(
      /출처/,
    );
  });
});

describe('실제 길이 검사 (2026-12-11: 36~38초 영상, 기준은 15~30초)', () => {
  it('stops a reel whose real voice track runs past 30 seconds, before rendering', async () => {
    const { lengthError, LIMITS } = await import('./script.ts');
    expect(LIMITS.maxSeconds).toBe(30);
    expect(lengthError(29.5)).toBeNull();
    expect(lengthError(36.4)).toMatch(/36초.*30초/);
    expect(lengthError(10)).toMatch(/12~30초/);
  });

  // #658: 썰 26~29초는 평균 12~20초에서 넘겼다 (지속률 중앙값 56.8%, 카드 ~25초는 84.3%).
  it('caps story reels at 25 seconds and leaves the other formats at 30', async () => {
    const { lengthError, maxSecondsFor } = await import('./script.ts');
    expect(maxSecondsFor('story')).toBe(25);
    expect(maxSecondsFor('card')).toBe(30);
    expect(maxSecondsFor('toon')).toBe(30);
    expect(lengthError(27, 'story')).toMatch(/27초.*12~25초/);
    expect(lengthError(24.6, 'story')).toBeNull();
    expect(lengthError(27, 'card')).toBeNull();
  });

  it('gives the real voice of a story a little slack over the estimate, never past 30', async () => {
    const { lengthError } = await import('./script.ts');
    expect(lengthError(25.8, 'story', { real: true })).toBeNull();
    expect(lengthError(27, 'story', { real: true })).toBeNull();
    expect(lengthError(28.6, 'story', { real: true })).toMatch(/29초.*12~25초/);
    expect(lengthError(30.5, 'card', { real: true })).toMatch(/31초|30초/);
  });

  it('rejects a story script whose estimate runs past 25 seconds', async () => {
    const { checkScript, estimateSeconds, SAMPLES } = await import('./script.ts');
    const long = {
      ...SAMPLES.story,
      lines: [
        ...SAMPLES.story.lines,
        { say: '그런데 다음 날 아침에 또 같은 일이 벌어졌어요 정말 어이가 없었어요' },
        { say: '저는 결국 참다 참다 그날 저녁에 이야기를 꺼내기로 마음먹었어요' },
      ],
    };
    expect(estimateSeconds(long)).toBeGreaterThan(25);
    expect(checkScript(long).join()).toMatch(/12~25초/);
    expect(estimateSeconds(SAMPLES.story)).toBeLessThanOrEqual(25);
  });
});

describe('한 가지 주제만 (사용자 2026-12-15 "탑3는 별로, 처음에 흥미 있고 한 가지 주제만 딱")', () => {
  it('rejects list hooks and titles for story and card', () => {
    const s = structuredClone(SAMPLES.story);
    s.hook = { text: '오늘 제일 싸운 논쟁 TOP3', highlight: 'TOP3' };
    expect(checkScript(s).join(' ')).toMatch(/한 가지/);
    const c = structuredClone(SAMPLES.card);
    c.title = '이번 주 커뮤 논쟁 모음';
    expect(checkScript(c).join(' ')).toMatch(/한 가지/);
  });

  it('keeps TOP3 out of the automatic mix by default', async () => {
    const { DEFAULT_STRATEGY } = await import('./ops.ts');
    expect(DEFAULT_STRATEGY.formats.top3).toBe(0);
  });
});
