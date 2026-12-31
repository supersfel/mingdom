import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  checkLong,
  datedErrors,
  repeatErrors,
  shotsOf,
  type LongLine,
  type LongScript,
} from './long.ts';
import { episodeId } from './teaser.ts';

const line = (image: string, extra: Partial<LongLine> = {}): LongLine => ({
  say: '가'.repeat(60),
  image: `File:${image}.jpg`,
  ...extra,
});
const script = (first: LongLine[]): LongScript => ({
  title: '은행나무는 왜 길가에 많을까',
  hook: '가을이면 우리는 땅을 보고 걷습니다.',
  chapters: [
    { title: '하나', lines: first },
    ...['둘', '셋', '넷', '다섯'].map((title) => ({
      title,
      lines: Array.from({ length: 14 }, (_, i) => line(`${title}${i}`)),
    })),
  ],
  sources: ['a', 'b', 'c'].map((x) => ({ title: x, url: `https://${x}.example/` })),
});
const chart = (values: number[]) => ({
  kind: 'bars' as const,
  title: '비율',
  items: values.map((value, i) => ({ label: `${i}`, value, text: `${value}%` })),
});

describe('one picture over several lines', () => {
  it('is a single shot, so the slow push-in does not restart at every sentence', () => {
    const s = script([line('A'), line('A'), line('B')]);
    expect(shotsOf(s).slice(0, 3)).toEqual([
      // The hook and the chapter card already sit on the first line's picture.
      expect.objectContaining({ key: 'c0l0', from: 'hook', image: 'File:A.jpg' }),
      expect.objectContaining({ key: 'c0l2', from: 'c0l2', image: 'File:B.jpg' }),
      expect.objectContaining({ key: 'c1l0', from: 'c1', image: 'File:둘0.jpg' }),
    ]);
  });
  it('may not stay for more than 3 lines, unless a chart breaks it up', () => {
    expect(checkLong(script(Array.from({ length: 3 }, () => line('A'))))).toEqual([]);
    expect(checkLong(script(Array.from({ length: 4 }, () => line('A')))).join()).toContain(
      '같은 사진',
    );
    const broken = [
      line('A'),
      line('A'),
      line('A', { chart: chart([2, 1]) }),
      line('A'),
      line('A'),
    ];
    expect(checkLong(script(broken))).toEqual([]);
  });
});

describe('a picture that keeps coming back (#810)', () => {
  it('may be shown twice; a run of lines over it counts once', () => {
    const twice = [line('A'), line('A'), line('B'), line('A')];
    expect(repeatErrors(script(twice))).toEqual([]);
  });
  it('is an error the third time, cuts included, and says where', () => {
    const cuts = [{ image: 'File:A.jpg' }];
    const thrice = [line('A'), line('B'), line('A'), line('C', { cuts })];
    expect(repeatErrors(script(thrice))).toEqual([
      '같은 사진이 3번 나와요 (2번까지): File:A.jpg (1장 1줄, 1장 3줄, 1장 4줄)',
    ]);
  });
});

describe('the words on a picture (#810)', () => {
  it('may not differ for one picture: a swapped photo that kept the old words', () => {
    const swapped = [line('A', { where: '브로모 화산' }), line('B'), line('A', { where: '논' })];
    expect(repeatErrors(script(swapped))).toEqual([
      '같은 사진인데 설명(where)이 달라요: File:A.jpg (브로모 화산 / 논)',
    ]);
    const same = [line('A', { where: '논' }), line('B'), line('A')];
    expect(repeatErrors(script(same))).toEqual([]);
  });
});

describe('charts', () => {
  const check = (c: unknown) =>
    checkLong(script([line('A', { chart: c } as Partial<LongLine>), line('B')])).join();
  it('takes numbers, bars and timelines', () => {
    expect(check({ kind: 'number', value: '102,794그루', label: '서울' })).toBe('');
    expect(check(chart([42.2, 37.1]))).toBe('');
    const items = [
      { when: '2억 년 전', what: '화석' },
      { when: '지금', what: '가로수' },
    ];
    expect(check({ kind: 'timeline', at: 1, items })).toBe('');
    expect(check({ kind: 'timeline', at: 2, items })).toContain('연표');
  });
  it('rejects broken ones instead of rendering an empty frame', () => {
    expect(check({ kind: 'number', value: '' })).toContain('숫자');
    expect(check(chart([42.2]))).toContain('막대');
    expect(check(chart([0, 0]))).toContain('막대');
    expect(check({ kind: 'pie' })).toContain('chart');
    expect(check(null)).toContain('chart');
  });
});

describe('scripts in long/', () => {
  const dir = new URL('../../long/', import.meta.url);
  const files = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.json')) : [];
  it('all pass the checks', () => {
    for (const f of files) {
      const s = JSON.parse(readFileSync(new URL(f, dir), 'utf8')) as LongScript;
      const notes = readFileSync(new URL(f.replace(/json$/, 'md'), dir), 'utf8');
      // What an online video says cannot be changed any more, so only its dated words are let through (#1112).
      const fixed = episodeId(notes) ? datedErrors(s) : [];
      expect({ f, errors: checkLong(s).filter((e) => !fixed.includes(e)) }).toEqual({
        f,
        errors: [],
      });
    }
  });
});

describe('first line of a chapter', () => {
  const map = { kind: 'region' as const, areas: ['MNG'] };
  it('needs a picture even under a map: the hook, cover and chapter card sit on it', () => {
    const bare: LongLine = { say: '가'.repeat(60), chart: map };
    expect(checkLong(script([bare, line('B')])).join()).toContain('1장 첫 줄');
    const other: LongLine = { ...bare, chart: { ...map, view: { lat: 1, lon: 1, span: 5 } } };
    expect(checkLong(script([line('A', { chart: map }), other]))).toEqual([]);
  });
});
