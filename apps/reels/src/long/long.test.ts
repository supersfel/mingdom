import { describe, expect, it } from 'vitest';
import {
  checkLong,
  punchErrors,
  punchStart,
  PUNCH_MAX,
  LONG_SYLLABLES_PER_SECOND,
  highlightParts,
  datedErrors,
  longLineErrors,
  numbersIn,
  storyErrors,
  chapterStarts,
  description,
  withCredits,
  SAMPLE_LONG,
  estimateMinutes,
  linesOf,
  chartSeconds,
  scenePrompt,
  picturesOf,
  shotsOf,
  shotTimes,
  stamp,
  subtitleChunks,
  type LongScript,
} from './long.ts';

const line = (n: number, i = 0) => ({ say: '가'.repeat(n), image: `File:Water deer ${i}.jpg` });
const ok: LongScript = {
  title: '고라니는 왜 아무도 안 먹을까',
  hook: '사슴고기는 고급 요리인데 고라니는 왜 식탁에 없을까요?',
  chapters: Array.from({ length: 5 }, (_, i) => ({
    title: `챕터 ${i + 1}`,
    lines: Array.from({ length: 12 }, (_, i) => line(60, i)),
  })),
  sources: [
    { title: '자료 1', url: 'https://a.example/1' },
    { title: '자료 2', url: 'https://a.example/2' },
    { title: '자료 3', url: 'https://a.example/3' },
  ],
};

describe('long-form script (#767: 지식 롱폼)', () => {
  it('passes a well-formed 8~15 minute script', () => {
    expect(estimateMinutes(ok)).toBeGreaterThan(8);
    expect(checkLong(ok)).toEqual([]);
  });
  it('rejects too short, too few chapters, too few sources and lines without a picture', () => {
    const bad: LongScript = {
      ...ok,
      chapters: [{ title: '하나', lines: [{ say: '짧아요' } as never] }],
      sources: [],
    };
    const errs = checkLong(bad).join(' / ');
    expect(errs).toMatch(/분/);
    expect(errs).toMatch(/챕터/);
    expect(errs).toMatch(/자료/);
    expect(errs).toMatch(/사진/);
  });
  it('only takes Commons file names and https sources', () => {
    const bad = structuredClone(ok);
    bad.chapters[0]!.lines[0]!.image = 'https://example.com/x.jpg';
    bad.sources[0]!.url = 'http://a.example';
    const errs = checkLong(bad).join(' / ');
    expect(errs).toMatch(/File:/);
    expect(errs).toMatch(/https/);
  });
  it('reads the hook, then every chapter title and line in order', () => {
    const l = linesOf(ok);
    expect(l[0]).toEqual({ key: 'hook', text: ok.hook, chapter: -1 });
    // #794: no "01 …" card between the hook and the first line; the story keeps going.
    expect(l[1]!.key).toBe('c0l0');
    expect(l.find((x) => x.key === 'c1')).toEqual({ key: 'c1', text: '챕터 2', chapter: 1 });
    expect(l.length).toBe(1 + 5 * 13 - 1);
  });
  it('keeps the hook short so the cover never holds the screen too long (#794)', () => {
    const long = {
      ...ok,
      hook: '섬이 1만 7천 개나 되는 나라에서, 1억 5천만 명이 넘는 사람이 한 섬에 모여 삽니다. 게다가 그 섬의 가장 큰 도시는 지금 가라앉고 있어요.',
    };
    expect(checkLong(long).join(' / ')).toMatch(/첫 문장\(hook\)이 길어요/);
    expect(checkLong(ok).join(' / ')).not.toMatch(/hook/);
  });
  it('refuses the same map twice in a row (#794: 20 s of one pink Egypt)', () => {
    const bad = structuredClone(ok);
    const map = { kind: 'region' as const, areas: ['EGY'], view: { lat: 26, lon: 30.8, span: 30 } };
    bad.chapters[0]!.lines[0]!.chart = { ...map, label: 'a' };
    bad.chapters[0]!.lines[1]!.chart = { ...map, value: 'b' };
    expect(checkLong(bad).join(' / ')).toMatch(/1장 2줄: 앞 줄과 같은 지도/);
    bad.chapters[0]!.lines[1]!.chart = { ...map, view: { lat: 27, lon: 31.5, span: 10 } };
    expect(checkLong(bad).join(' / ')).not.toMatch(/같은 지도/);
  });
  it("lets a chart give way to the line's photo on a long line (#794)", () => {
    expect(chartSeconds(12, true)).toBe(6);
    expect(chartSeconds(7, true)).toBe(7);
    expect(chartSeconds(12, false)).toBe(12);
  });
});

describe('YouTube description with chapters', () => {
  it('formats time stamps', () => {
    expect(stamp(0)).toBe('00:00');
    expect(stamp(75.6)).toBe('01:15');
    expect(stamp(3725)).toBe('1:02:05');
  });
  it('starts the first chapter at 00:00 and lists chapters and sources', () => {
    const starts = chapterStarts(
      linesOf(ok).map((l, i) => ({ key: l.key, start: i * 10 })),
      ok,
    );
    expect(starts[0]).toBe(0);
    expect(starts[1]).toBe(13 * 10);
    const d = description(ok, starts, ['사진: A · CC BY 4.0']);
    expect(d).toContain('00:00 챕터 1');
    expect(d).toContain('02:10 챕터 2');
    expect(d).toContain('https://a.example/3');
    expect(d).toContain('CC BY 4.0: A');
  });

  it('groups photo credits by licence, so a hundred photos fit in the description (#821)', () => {
    const d = description(ok, [0], ['사진: A · CC BY 4.0', '사진: B · CC0', '사진: C · CC BY 4.0']);
    expect(d).toContain('CC BY 4.0: A / C\nCC0: B');
    expect(d).not.toContain('사진: A');
  });

  it('opens the description with the question viewers answer in the comments (#821)', () => {
    const ask = '당신이라면 어디서 멈추시겠습니까?';
    expect(
      description({ ...ok, ask }, [0], [])
        .split('\n')
        .slice(0, 2),
    ).toEqual([ask, ok.hook]);
    expect(description(ok, [0], []).split('\n')[0]).toBe(ok.hook);
  });
});

describe('subtitles for long-form', () => {
  const w = (text: string, start: number) => ({ text, start, end: start + 0.4 });
  /** Words as the voice reports them: no punctuation, half a second apart. */
  const said = (text: string) =>
    text
      .replace(/[.,?!]/g, '')
      .split(' ')
      .map((t, i) => w(t, i / 2));
  const texts = (text: string, max?: number) =>
    subtitleChunks(said(text), text, max).map((c) => c.text);

  it("shows the script even when the voice reports a word that isn't there (#821)", () => {
    const text = '마리아나 해구. 서울에서 멀어요.';
    const spoken = ['마리아나', '해구', '서', '구', '서울에서', '멀어요'].map((x, i) => w(x, i));
    const chunks = subtitleChunks(spoken, text, 20);
    expect(chunks.map((c) => c.text)).toEqual(['마리아나 해구.', '서울에서 멀어요.']);
    expect(chunks[1]!.end).toBeCloseTo(5.4);
    expect(chunks[1]!.start).toBeGreaterThanOrEqual(2);
  });
  it('keeps the spoken words when they say something else altogether', () => {
    expect(subtitleChunks([w('안녕하세요', 0)], '전혀 다른 글').map((c) => c.text)).toEqual([
      '안녕하세요',
    ]);
  });

  it('groups words into readable chunks of up to maxChars, timed by the words', () => {
    const text = '고라니는 한국과 중국에만 사는 사슴이에요';
    const chunks = subtitleChunks(said(text), text, 8);
    expect(chunks.map((c) => c.text)).toEqual(['고라니는 한국과', '중국에만 사는', '사슴이에요']);
    expect(chunks[0]!.start).toBe(0);
    expect(chunks[0]!.end).toBe(1);
    expect(chunks.at(-1)!.end).toBe(2.4);
  });
  it('never leaves one word alone when the line can be split evenly', () => {
    const chunks = texts('이렇게 냄새나는 나무를, 하필 사람이 제일 많이 다니는 길에 심었습니다.');
    expect(chunks).toEqual([
      '이렇게 냄새나는 나무를,',
      '하필 사람이 제일 많이 다니는 길에 심었습니다.',
    ]);
  });
  it('starts a new chunk at a new sentence and keeps the punctuation of the script', () => {
    expect(texts('그것도 한두 그루가 아닙니다. 서울에만 십만 그루가 넘습니다.')).toEqual([
      '그것도 한두 그루가 아닙니다.',
      '서울에만 십만 그루가 넘습니다.',
    ]);
  });
  it('does not start a chunk with a word that leans on the one before', () => {
    const starts = [
      '2013년 서울 세종로에 은행나무를 심을 때도 이 기술로 수나무를 골랐습니다.',
      '여러분 동네의 은행나무는 그대로 두는 게 좋을까요, 바꾸는 게 좋을까요?',
      '2004년에는 서울 가로수 열 그루 중 네 그루가 은행나무였습니다.',
      '길에 심고 한참 뒤, 은행이 떨어지고 나서야 암나무인 걸 알게 된 거죠.',
    ].flatMap((x) =>
      texts(x)
        .slice(1)
        .map((c) => c.split(' ')[0]),
    );
    expect(starts.filter((x) => /^(때도|게|중|나서야)$/.test(x!))).toEqual([]);
  });
  it('follows the voice when it splits a written word in two', () => {
    const chunks = subtitleChunks(
      [w('1971', 0), w('년에', 0.5), w('정했어요', 1), w('왜일까요', 1.5)],
      '1971년에 정했어요. 왜일까요?',
      11,
    );
    expect(chunks).toEqual([
      { text: '1971년에 정했어요.', start: 0, end: 1.5 },
      { text: '왜일까요?', start: 1.5, end: 1.9 },
    ]);
  });
  it('falls back to the spoken words when they do not match the script', () => {
    const chunks = subtitleChunks([w('십만', 0), w('그루', 0.5)], '100,000그루');
    expect(chunks).toEqual([{ text: '십만 그루', start: 0, end: 0.9 }]);
    expect(subtitleChunks([], '아무 말')).toEqual([]);
  });
  it('keeps a word longer than the limit whole', () => {
    expect(texts('가나다라마바사아자차 끝', 5)).toEqual(['가나다라마바사아자차', '끝']);
  });
});

describe('AI scenes (#780)', () => {
  const base = structuredClone(ok);
  it('takes a scene prompt instead of a Commons photo', () => {
    const s = structuredClone(base);
    s.chapters[0]!.lines[0] = { say: '가'.repeat(60), scene: 'workers carrying bananas' } as never;
    expect(checkLong(s)).toEqual([]);
  });
  it('lists the shots of a line: several scenes, one scene, or the photo', () => {
    expect(picturesOf({ shots: ['a', 'b'] })).toEqual([
      { kind: 'scene', prompt: 'a' },
      { kind: 'scene', prompt: 'b' },
    ]);
    expect(picturesOf({ scene: 'a' })).toEqual([{ kind: 'scene', prompt: 'a' }]);
    expect(picturesOf({ image: 'File:a.jpg' })).toEqual([{ kind: 'photo', title: 'File:a.jpg' }]);
  });
  it('splits a line evenly between its shots', () => {
    expect(shotTimes(10, 16, 3)).toEqual([10, 12, 14]);
    expect(shotTimes(10, 16, 1)).toEqual([10]);
  });
  it('prompts start with the episode style and forbid text', () => {
    const p = scenePrompt('cinematic painting', 'a dying banana plant');
    expect(p.startsWith('cinematic painting')).toBe(true);
    expect(p).toMatch(/no text/i);
  });
});

describe('shot list with AI scenes (#780)', () => {
  const script = (lines: object[]) =>
    ({ title: 't', hook: 'h', chapters: [{ title: 'c', lines }], sources: [] }) as never;
  it('gives every scene of a line its own shot, part by part', () => {
    const shots = shotsOf(
      script([
        { say: 'a', shots: ['p1', 'p2', 'p3'] },
        { say: 'b', scene: 'p4' },
      ]),
    );
    expect(shots.map((s) => [s.key, s.line, s.part, s.parts])).toEqual([
      ['c0l0', 'c0l0', 0, 3],
      ['c0l0s1', 'c0l0', 1, 3],
      ['c0l0s2', 'c0l0', 2, 3],
      ['c0l1', 'c0l1', 0, 1],
    ]);
    expect(shots[0]!.from).toBe('hook');
  });
  it('still runs one photo over several lines as one shot', () => {
    const shots = shotsOf(
      script([
        { say: 'a', image: 'File:a.jpg' },
        { say: 'b', image: 'File:a.jpg' },
        { say: 'c', scene: 'x' },
      ]),
    );
    expect(shots.map((s) => s.key)).toEqual(['c0l0', 'c0l2']);
  });
});

describe('story, not a fact list (#813)', () => {
  it('counts numbers in a line', () => {
    expect(numbersIn('1883년에 3만 6천 명, 4,800킬로미터')).toBe(4);
    expect(numbersIn('그 순간 해리는 아무것도 하지 못했습니다.')).toBe(0);
  });
  it('flags a line with more than two numbers', () => {
    const errs = storyErrors({
      chapters: [{ title: 't', lines: [{ say: '1883년에 3만 명, 4,800킬로미터였습니다.' }] }],
    });
    expect(errs.join()).toContain('숫자');
  });
  it('flags a chapter with more numbers than lines', () => {
    const errs = storyErrors({
      chapters: [
        {
          title: 't',
          lines: [
            { say: '1년에 2번 왔습니다.' },
            { say: '3명이 4번 봤습니다.' },
            { say: '그날 밤이었죠.' },
          ],
        },
      ],
    });
    expect(errs.join()).toContain('1장');
  });
  it('flags explainer endings (~에요/~해요) over the narrator voice', () => {
    const errs = storyErrors({
      chapters: [{ title: 't', lines: [{ say: '자바섬이에요. 사람이 많아요. 화산이 있죠.' }] }],
    });
    expect(errs.join()).toContain('해설체');
    expect(
      storyErrors({
        chapters: [
          { title: 't', lines: [{ say: '그 순간이었습니다. 볼드모트는 얼어붙었죠. 왜였을까요?' }] },
        ],
      }),
    ).toEqual([]);
  });
});

describe('ladder episodes keep pictures moving (#817)', () => {
  const ladder = {
    title: '깊이',
    steps: [0, 0.3, 0.6, 1].map((level, i) => ({ value: `${i}`, label: `단계${i}`, level })),
  };
  it('want a second picture on a line longer than about 7 seconds', () => {
    const long = { say: '가'.repeat(50), image: 'File:A.jpg' };
    expect(longLineErrors({ ladder, chapters: [{ title: 't', lines: [long] }] }).join()).toContain(
      '1장 1줄',
    );
    const two = { ...long, cuts: [{ image: 'File:B.jpg' }] };
    expect(longLineErrors({ ladder, chapters: [{ title: 't', lines: [two] }] })).toEqual([]);
    expect(longLineErrors({ chapters: [{ title: 't', lines: [long] }] })).toEqual([]);
  });
});

describe('subtitle highlights (#819)', () => {
  it('marks the words that carry a number', () => {
    expect(highlightParts('지금부터 11킬로미터, 끝까지 갑니다')).toEqual([
      { text: '지금부터 ', hot: false },
      { text: '11킬로미터,', hot: true },
      { text: ' 끝까지 갑니다', hot: false },
    ]);
    expect(highlightParts('숫자 없음')).toEqual([{ text: '숫자 없음', hot: false }]);
  });
});

describe('photo credits in the description (#827)', () => {
  const credits = (...c: string[]) =>
    description(SAMPLE_LONG, [0], c).split('사진 (Wikimedia Commons)\n')[1];
  it('writes only the credits anew, keeping what follows them (#950)', () => {
    const old = `${description(SAMPLE_LONG, [0], ['사진: The original upl · CC BY 3.0'])}\n\n지도: NASA`;
    const now = withCredits(old, ['사진: WaffenSS · CC BY 3.0', '사진: B · CC0']);
    expect(now).toBe(
      `${description(SAMPLE_LONG, [0], ['사진: WaffenSS · CC BY 3.0', '사진: B · CC0'])}\n\n지도: NASA`,
    );
    expect(() => withCredits('사진 없음', [])).toThrow(/출처/);
  });
  it('leaves out where a photographer lives', () => {
    expect(credits('사진: Greg Schechter from San Francisco, USA · CC BY 2.0')).toBe(
      'CC BY 2.0: Greg Schechter',
    );
  });
  it('names an agency once, however its public domain photos are signed', () => {
    expect(
      credits(
        '사진: NASA/JPL-Caltech · 퍼블릭 도메인',
        '사진: NASA, ESA and The Hubble Heritage Team ( · 퍼블릭 도메인',
        '사진: U.S. Air Force photo/Staff Sgt. Jim Arao · 퍼블릭 도메인',
        '사진: Staff Sgt. Nika Glover, U.S. Air Force · 퍼블릭 도메인',
      ),
    ).toBe('퍼블릭 도메인: NASA / U.S. Air Force');
  });
  it('names the Navy, the Space Force and NASA however they sign (#829)', () => {
    expect(
      credits(
        '사진: U.S. Navy photo by Mass Communication Sp · 퍼블릭 도메인',
        '사진: Official Navy Page from United States of · 퍼블릭 도메인',
        '사진: Mass Communication Specialist Ryan D. Mc · 퍼블릭 도메인',
        '사진: U.S. Space Force photo by Airman 1st Cla · 퍼블릭 도메인',
        '사진: (Credit: NASA/CXC/IoA/J.Sanders et al.) · 퍼블릭 도메인',
        '사진: Perseus Cluster: X-ray: NASA/CXC/SAO/V.  · 퍼블릭 도메인',
      ),
    ).toBe('퍼블릭 도메인: U.S. Navy / U.S. Space Force / NASA');
    expect(
      credits(
        '사진: MCSN Andrew Schneider · 퍼블릭 도메인',
        '사진: PH1 Dave McLean, USN · 퍼블릭 도메인',
        '사진: U.S. Department of Defense Current Photo · 퍼블릭 도메인',
        '사진: Photo by Hallie Larsen, National Park Se · 퍼블릭 도메인',
        '사진: Bob Hyatt, U.S. National Weather Service · 퍼블릭 도메인',
        '사진: Miscellaneous Items in High Demand, PPOC · 퍼블릭 도메인',
      ),
    ).toBe('퍼블릭 도메인: U.S. Navy / U.S. DoD / NPS / NWS / Library of Congress');
    expect(credits('사진: U.S. Navy photo by A. Kim · CC BY 2.0')).toBe(
      'CC BY 2.0: U.S. Navy photo by A. Kim',
    );
  });
  it('keeps only the name of "I, …, took this photograph"', () => {
    expect(
      credits(
        '사진: I, Alfred Leitner, took this photograph  · 퍼블릭 도메인',
        '사진: [I, Alfred Leitner, took this photograph · 퍼블릭 도메인',
      ),
    ).toBe('퍼블릭 도메인: Alfred Leitner');
  });
  it('names the Air Force, NIST, the land bureau and parks however they sign (#831)', () => {
    expect(
      credits(
        '사진: USAF / Judson Brohmer · 퍼블릭 도메인',
        '사진: TSgt. Michael Haggerty, USAF · 퍼블릭 도메인',
        '사진: United States Air Force · 퍼블릭 도메인',
        '사진: Credit: N. Phillips/NIST · 퍼블릭 도메인',
        '사진: National Institute of Standards and Tech · 퍼블릭 도메인',
        '사진: Bureau of Land Management (BLM) Arizona · 퍼블릭 도메인',
        '사진: Joshua Tree National Park · 퍼블릭 도메인',
      ),
    ).toBe('퍼블릭 도메인: U.S. Air Force / NIST / BLM / NPS');
  });

  it('never shortens an agency on a licence that asks for the name', () => {
    expect(credits('사진: ESA/NASA/JPL-Caltech · CC BY 4.0')).toBe(
      'CC BY 4.0: ESA/NASA/JPL-Caltech',
    );
  });
});

describe('punchStart: the punch lands when its words are spoken (#823)', () => {
  const words = [
    { text: '아닙니다', start: 0.5, end: 1 },
    { text: '범인은', start: 1.4, end: 1.8 },
    { text: '오존입니다', start: 1.8, end: 2.5 },
  ];
  const say = '아닙니다. 범인은 오존입니다.';

  it('starts with the line without punchAt', () => {
    expect(punchStart({ say }, words, { length: 5 })).toBe(0);
    expect(punchStart({ say }, words, { length: 5, gauge: 2 })).toBe(2);
  });
  it('waits for the word punchAt points to', () => {
    expect(punchStart({ say, punchAt: '범인은 오존' }, words, { length: 5 })).toBe(1.4);
    expect(punchStart({ say, punchAt: '오존' }, words, { length: 5 })).toBe(1.8);
  });
  it('comes after the gauge, and early enough to be read before the line ends', () => {
    expect(punchStart({ say, punchAt: '오존' }, words, { length: 5, gauge: 2 })).toBe(2);
    expect(punchStart({ say, punchAt: '오존' }, words, { length: 2.6 })).toBeCloseTo(1.4);
  });
  it('rejects a punchAt the line does not say, or one without a punch', () => {
    const at = (l: object) => punchErrors({ chapters: [{ title: 't', lines: [{ say, ...l }] }] });
    expect(at({ punch: '오존', punchAt: '오존' })).toEqual([]);
    expect(at({ punch: '오존', punchAt: '산소' }).join()).toContain('punchAt');
    expect(at({ punchAt: '오존' }).join()).toContain('punchAt');
  });
});

describe('pace (#887)', () => {
  it('speaks at least as fast as the benchmarks (6.5+ syllables a second)', () => {
    expect(LONG_SYLLABLES_PER_SECOND).toBeGreaterThanOrEqual(6.5);
  });
  it('allows a short punch line on screen, and says when it is too long', () => {
    const ok = { title: 't', lines: [{ say: '가', punch: '나여 운영자' }] };
    expect(punchErrors({ chapters: [ok] })).toEqual([]);
    const long = { title: 't', lines: [{ say: '가', punch: '가'.repeat(PUNCH_MAX + 1) }] };
    expect(punchErrors({ chapters: [long] }).join()).toContain('1장 1줄');
  });
});

describe('datedErrors (#1086: finished episodes wait for weeks, past New Year)', () => {
  const said = (say: string) => ({ ...ok, chapters: [{ title: 't', lines: [{ say }] }] });
  it('flags years told from the day of writing', () => {
    for (const w of ['올해 봄입니다', '작년 여름이었죠', '재작년에 끝났습니다'])
      expect(datedErrors(said(w)).join()).toContain('1장 1줄');
  });
  it('flags a month told from the day of writing, but not a length of months (#1112)', () => {
    for (const w of ['지난 12월, 고속도로가 계획에 들어갔습니다', '지난 3월이었죠'])
      expect(datedErrors(said(w)).join()).toContain('1장 1줄');
    expect(datedErrors(said('2026년 12월입니다. 지난 12개월 동안이었죠.'))).toEqual([]);
  });
  it('checks the title, the hook and the question too', () => {
    expect(datedErrors({ ...ok, title: '올해 가장 추운 날' }).join()).toContain('제목');
    expect(datedErrors({ ...ok, hook: '작년 겨울이었습니다.' }).join()).toContain('첫 문장');
    expect(datedErrors({ ...ok, ask: '올해는 어땠습니까?' }).join()).toContain('질문');
  });
  it('leaves a named year and years inside a story alone', () => {
    expect(datedErrors(said('2026년 봄입니다. 그해 여름, 지난해까지 없던 노선이죠.'))).toEqual([]);
  });
  it('leaves what someone else said alone, but not the sentence beside it', () => {
    expect(datedErrors(said('작년에는 백만 원쯤 팔았는데, 올해는 8만 원이라고요.'))).toEqual([]);
    expect(datedErrors(said('손님이 없다고요. 올해 봄의 일입니다.')).join()).toContain('올해');
  });
  it('is part of checkLong', () => {
    expect(checkLong({ ...ok, hook: '올해 봄이었습니다.' }).join()).toContain('올해');
  });
});
