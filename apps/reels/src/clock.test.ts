import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  clockErrors,
  dateOf,
  every,
  rateLine,
  planClock,
  progressAt,
  type ClockScript,
} from './clock.ts';

const births = JSON.parse(readFileSync('sims/0002-births.json', 'utf8')) as ClockScript;

describe('dateOf', () => {
  it('turns a share of the year into a calendar day', () => {
    expect(dateOf(2025, 0)).toEqual({ month: 1, day: 1 });
    expect(dateOf(2025, 31 / 365)).toEqual({ month: 2, day: 1 });
    expect(dateOf(2025, 1)).toEqual({ month: 12, day: 31 });
    // 1972 had a 29 February.
    expect(dateOf(1972, 59 / 366)).toEqual({ month: 2, day: 29 });
  });
});

describe('every', () => {
  it('says how often one happens', () => {
    expect(every(254_500, 2025)).toBe('2분 4초');
    expect(every(363_400, 2025)).toBe('1분 27초');
    expect(every(1_006_645, 1970)).toBe('31초');
  });
});

describe('rateLine (#1023)', () => {
  it('says one per so long when rare, so many per second when not', () => {
    expect(
      rateLine({ label: '', total: 254_341, tone: 'birth', one: '아기 1명' }, 2025, '명'),
    ).toBe('2분 4초마다 아기 1명');
    expect(rateLine({ label: '', total: 18_940_000, tone: 'birth', one: '1명' }, 2025, '명')).toBe(
      '1.7초마다 1명',
    );
    expect(rateLine({ label: '', total: 6_417_730_000, tone: 'birth', one: '' }, 2025, '개')).toBe(
      '1초마다 204개',
    );
  });
});

describe('planClock', () => {
  const p = planClock(births);
  it('fits a Short, phases in order', () => {
    expect(p.total).toBeGreaterThan(50);
    expect(p.total).toBeLessThan(62);
    expect(p.mainStart).toBeLessThan(p.mainEnd);
    expect(p.mainEnd).toBeLessThan(p.twistStart);
    expect(p.twistEnd).toBeLessThan(p.askStart);
  });

  it('moves from the first frame: days pass and dots light within half a second (#1023)', () => {
    expect(p.mainStart).toBe(0);
    const early = progressAt(0.5, p.mainStart, p.mainEnd, true);
    expect(dateOf(2025, early).day).toBeGreaterThanOrEqual(5);
    expect((births.main.flows[0]!.total * early) / births.per).toBeGreaterThan(30);
  });

  it('keeps a running start honest: never backwards, no jump, exactly the total at the end', () => {
    let last = progressAt(0, 0, 30, true);
    expect(last).toBe(0);
    for (let t = 0.1; t <= 30; t += 0.1) {
      const now = progressAt(t, 0, 30, true);
      expect(now).toBeGreaterThanOrEqual(last);
      expect(now - last).toBeLessThan(0.005);
      last = now;
    }
    expect(progressAt(30, 0, 30, true)).toBe(1);
  });

  it('runs the year from 0 to 1 and holds', () => {
    expect(progressAt(p.mainStart, p.mainStart, p.mainEnd)).toBe(0);
    expect(progressAt(p.mainEnd, p.mainStart, p.mainEnd)).toBe(1);
    expect(progressAt(p.mainEnd + 3, p.mainStart, p.mainEnd)).toBe(1);
    const mid = progressAt((p.mainStart + p.mainEnd) / 2, p.mainStart, p.mainEnd);
    expect(mid).toBeGreaterThan(0.3);
    expect(mid).toBeLessThan(0.7);
  });
});

describe('clockErrors', () => {
  it('passes every stocked clock sim', () => {
    for (const f of readdirSync('sims').filter((x) => /^\d+-.*\.json$/.test(x))) {
      const s = JSON.parse(readFileSync(`sims/${f}`, 'utf8')) as { kind: string };
      if (s.kind === 'clock') expect(clockErrors(s as ClockScript), f).toEqual([]);
    }
  });

  it('says its topic in the pinned question, so no two openings look the same (#1023)', () => {
    const all = readdirSync('sims')
      .filter((x) => /^\d+-.*\.json$/.test(x))
      .map((f) =>
        (JSON.parse(readFileSync(`sims/${f}`, 'utf8')) as ClockScript).question.join(' '),
      );
    expect(new Set(all).size).toBe(all.length);
  });

  it('needs the closing line that asks for a comment', () => {
    expect(clockErrors({ ...births, reply: '' }).join()).toContain('reply');
  });

  it('needs sources and dots that fit the map', () => {
    const bad: ClockScript = {
      ...births,
      sources: ['하나'],
      per: 10,
    };
    const errs = clockErrors(bad, 4000);
    expect(errs.some((e) => e.includes('출처'))).toBe(true);
    expect(errs.some((e) => e.includes('점'))).toBe(true);
  });
});
