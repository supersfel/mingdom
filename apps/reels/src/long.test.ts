import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  chapterStamps,
  checkLong,
  LONG,
  longDescription,
  longSegments,
  longSeconds,
  placeLong,
  visualAt,
  type LongScript,
} from './long.ts';

/** 6 chapters of 14 lines: about nine minutes. */
function sample(): LongScript {
  return {
    title: '가을마다 욕먹는 나무를 왜 계속 심었을까',
    thumb: { text: '이 나무, 왜 심었을까', highlight: '왜' },
    chapters: Array.from({ length: 6 }, (_, c) => ({
      title: `${c + 1}번째 이야기`,
      lines: Array.from({ length: 14 }, (_, l) => ({
        say: `은행나무는 도시의 매연과 병충해를 잘 견디는 나무로 알려져 있습니다 ${c}${l}`,
        ...(l % 3 === 0 ? { photo: `File:P${c}-${l}.jpg` } : {}),
      })),
    })),
    facts: Array.from({ length: 6 }, (_, i) => ({
      chapter: i + 1,
      claim: `사실 ${i}`,
      url: `https://site${i}.example/a`,
      source: `자료 ${i}`,
    })),
  };
}
const change = (f: (s: LongScript) => void) => {
  const s = sample();
  f(s);
  return checkLong(s).join('\n');
};

describe('checkLong', () => {
  it('accepts a sourced 8~15 minute script', () => {
    expect(checkLong(sample())).toEqual([]);
  });
  it('rejects anything that is not a script instead of throwing', () => {
    expect(checkLong(null)).not.toEqual([]);
    expect(checkLong({ title: 'x', chapters: [null], facts: [null] })).not.toEqual([]);
  });
  it('rejects a script that is too short or too long', () => {
    expect(change((s) => s.chapters.forEach((c) => c.lines.splice(6)))).toContain('8~15분');
    expect(
      change((s) => s.chapters.forEach((c) => c.lines.push(...c.lines, ...c.lines))),
    ).toContain('8~15분');
  });
  it('needs a source for every chapter, from three sites or more', () => {
    expect(change((s) => s.facts.pop())).toContain('6장');
    expect(change((s) => s.facts.forEach((f) => (f.url = 'https://one.example/')))).toContain(
      '3곳',
    );
    expect(change((s) => (s.facts[0]!.url = 'http://a.example'))).toContain('https');
  });
  it('opens on a picture and never holds one for long', () => {
    expect(change((s) => delete s.chapters[0]!.lines[0]!.photo)).toContain('첫 줄');
    expect(change((s) => s.chapters[2]!.lines.forEach((l) => delete l.photo))).toContain(
      '같은 화면',
    );
  });
  it('keeps each line to two subtitle rows', () => {
    expect(change((s) => (s.chapters[1]!.lines[2]!.say = '가'.repeat(LONG.say + 1)))).toContain(
      '2장 3줄',
    );
  });
  it('takes a photo or a graphic, not both', () => {
    expect(
      change(
        (s) => (s.chapters[0]!.lines[0]!.graphic = { kind: 'number', value: '1', label: '하나' }),
      ),
    ).toContain('하나만');
  });
  it('checks graphics', () => {
    const bars = (values: number[]) =>
      change((s) => {
        delete s.chapters[1]!.lines[0]!.photo;
        s.chapters[1]!.lines[0]!.graphic = {
          kind: 'bars',
          title: '비율',
          items: values.map((value) => ({ label: 'a', value, text: 'a' })),
        };
      });
    expect(bars([42, 35])).toBe('');
    expect(bars([42])).toContain('막대');
    expect(bars([0, 0])).toContain('막대');
  });
});

describe('voice and pictures', () => {
  it('reads every line in order', () => {
    const segs = longSegments(sample());
    expect(segs).toHaveLength(84);
    expect(segs[0]!.key).toBe('c0l0');
    expect(segs.at(-1)!.key).toBe('c5l13');
  });
  it('breathes longer between chapters than between lines', () => {
    const p = placeLong([
      { key: 'c0l0', length: 2 },
      { key: 'c0l1', length: 2 },
      { key: 'c1l0', length: 2 },
    ]);
    expect(p[1]!.start - p[0]!.end).toBeCloseTo(LONG.gap);
    expect(p[2]!.start - p[1]!.end).toBeCloseTo(LONG.chapterGap);
  });
  it('keeps the last picture until a new one comes', () => {
    const s = sample();
    expect(visualAt(s, 'c0l2')).toMatchObject({ key: 'c0l0' });
    expect(visualAt(s, 'c0l3')).toMatchObject({ key: 'c0l3' });
  });
});

describe('description', () => {
  const clips = longSegments(sample()).map((s, i) => ({
    key: s.key,
    file: '',
    words: [],
    start: i * 6.5,
    end: i * 6.5 + 6,
  }));
  it('stamps chapters from 0:00, as YouTube needs', () => {
    const stamps = chapterStamps(sample(), { clips, duration: 550 });
    expect(stamps[0]).toBe('0:00 1번째 이야기');
    expect(stamps[1]).toBe('1:31 2번째 이야기');
  });
  it('lists sources and photo credits once each', () => {
    const text = longDescription(sample(), { clips, duration: 550 }, ['사진: A', '사진: A']);
    expect(text).toContain('자료 0 https://site0.example/a');
    expect(text.match(/사진: A/g)).toHaveLength(1);
    expect(text.length).toBeLessThanOrEqual(5000);
  });
});

describe('long/ scripts', () => {
  const dir = new URL('../long/', import.meta.url);
  it.each(readdirSync(dir))('%s passes the checks', (file) => {
    const s = JSON.parse(readFileSync(new URL(file, dir), 'utf8')) as LongScript;
    expect(checkLong(s)).toEqual([]);
    expect(longSeconds(s)).toBeGreaterThan(0);
  });
});
