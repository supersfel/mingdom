import { describe, expect, it } from 'vitest';
import { STAYS, STAY_NIGHTS, chooseStay, markBooked, stayChoice } from './stays.ts';
import { picksOf } from './course.ts';

describe('숙소 (사용자 2026-12-10)', () => {
  it('has candidates with a price note and a link for every night group, one best each', () => {
    for (const n of STAY_NIGHTS) {
      const list = STAYS.filter((s) => s.night === n.id);
      expect(list.length, n.id).toBeGreaterThanOrEqual(3);
      expect(list.filter((s) => s.best)).toHaveLength(1);
      for (const s of list) {
        expect(s.price.length, s.id).toBeGreaterThan(3);
        expect(s.links.length, s.id).toBeGreaterThan(0);
        for (const l of s.links) expect(l.url).toMatch(/^https:\/\//);
      }
    }
  });
  it('remembers the choice and the booking next to the course, without touching picks', () => {
    let c = chooseStay({ picks: ['a'] }, 'gero', 'suimeikan');
    expect(stayChoice(c, 'gero')).toEqual({ id: 'suimeikan', booked: false });
    c = markBooked(c, 'gero', true);
    expect(stayChoice(c, 'gero')).toEqual({ id: 'suimeikan', booked: true });
    c = chooseStay(c, 'gero', 'yunoshimakan');
    expect(stayChoice(c, 'gero')).toEqual({ id: 'yunoshimakan', booked: false });
    expect(picksOf(c)).toEqual(['a']);
    expect(stayChoice(chooseStay(c, 'gero', null), 'gero').id).toBeNull();
  });
});
