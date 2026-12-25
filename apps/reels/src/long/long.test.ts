import { describe, expect, it } from 'vitest';
import {
  checkLong,
  chapterStarts,
  description,
  estimateMinutes,
  linesOf,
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
    expect(l[1]).toEqual({ key: 'c0', text: '챕터 1', chapter: 0 });
    expect(l[2]!.key).toBe('c0l0');
    expect(l.length).toBe(1 + 5 * 13);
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
    expect(starts[1]).toBe(14 * 10);
    const d = description(ok, starts, ['사진: A · CC BY 4.0']);
    expect(d).toContain('00:00 챕터 1');
    expect(d).toContain('02:20 챕터 2');
    expect(d).toContain('https://a.example/3');
    expect(d).toContain('사진: A · CC BY 4.0');
  });
});

describe('subtitles for long-form', () => {
  it('groups words into readable chunks of up to maxChars, timed by the words', () => {
    const w = (text: string, start: number) => ({ text, start, end: start + 0.4 });
    const chunks = subtitleChunks(
      [w('고라니는', 0), w('한국과', 0.5), w('중국에만', 1), w('사는', 1.5), w('사슴이에요', 2)],
      8,
    );
    expect(chunks.map((c) => c.text)).toEqual(['고라니는 한국과', '중국에만 사는', '사슴이에요']);
    expect(chunks[0]!.start).toBe(0);
    expect(chunks[0]!.end).toBe(1);
    expect(chunks.at(-1)!.end).toBe(2.4);
  });
});
