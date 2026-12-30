import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  CLOCK_ON_ACCENT,
  clockErrors,
  dateOf,
  every,
  mapTop,
  rateLine,
  planClock,
  progressAt,
  rewindAt,
  type ClockScript,
} from './clock.ts';
import { contrast } from './theme.ts';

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

  it('opens on a full map and rewinds to 1 January within a second (#1034)', () => {
    expect(rewindAt(0, p.mainStart)).toBe(1);
    expect(rewindAt(p.mainStart, p.mainStart)).toBe(0);
    expect(p.mainStart).toBeLessThanOrEqual(1);
    // Already moving on the third frame, and never forwards.
    expect(rewindAt(0.1, p.mainStart)).toBeLessThan(0.99);
    for (let t = 0.05; t <= p.mainStart; t += 0.05)
      expect(rewindAt(t, p.mainStart)).toBeLessThan(rewindAt(t - 0.05, p.mainStart));
  });

  it('then days pass and dots light within half a second (#1023)', () => {
    const early = progressAt(p.mainStart + 0.5, p.mainStart, p.mainEnd, true);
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

const clocks = readdirSync('sims')
  .filter((x) => /^\d+-.*\.json$/.test(x))
  .map((f) => JSON.parse(readFileSync(`sims/${f}`, 'utf8')) as ClockScript)
  .filter((s) => s.kind === 'clock');

describe('look (#1049)', () => {
  it('gives every video its own colour and its own picture', () => {
    expect(new Set(clocks.map((s) => s.look.accent)).size).toBe(clocks.length);
    expect(new Set(clocks.map((s) => s.look.icon)).size).toBe(clocks.length);
    expect(new Set(clocks.map((s) => s.look.night[0])).size).toBe(clocks.length);
  });

  it('keeps the numbers readable on the background and on the pills', () => {
    for (const { look, title } of clocks) {
      for (const bg of look.night) expect(contrast(look.accent, bg), title).toBeGreaterThan(4.5);
      expect(contrast(CLOCK_ON_ACCENT, look.accent), title).toBeGreaterThan(4.5);
    }
  });

  it('blocks a script without a look or with an unknown picture', () => {
    expect(clockErrors({ ...births, look: undefined as never }).join()).toContain('look');
    const ufo = { ...births.look, icon: 'ufo' as never };
    expect(clockErrors({ ...births, look: ufo }).join()).toContain('ufo');
  });

  it('draws the map larger when there is one counter', () => {
    expect(mapTop(1)).toBeLessThan(mapTop(2));
  });
});

describe('clockErrors', () => {
  it('blocks a promised length the year does not take (#1034)', () => {
    const wrong = { ...births, question: ['1년 치 탄생과 이별을', '1분으로 줄이면?'] };
    expect(clockErrors(wrong as ClockScript).join()).toContain('30초');
    expect(clockErrors({ ...births, title: '1년을 1분으로 줄이면, 한국' }).join()).toContain(
      '30초',
    );
  });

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
