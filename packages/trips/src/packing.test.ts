import { describe, expect, it } from 'vitest';
import { packList, packProgress, packedOf, togglePacked } from './packing.ts';
import { NAGOYA_2027 } from './nagoya-2027.ts';

const base = [
  { id: 'passport', text: '여권' },
  { id: 'yen', text: '엔화', why: '작은 가게는 현금만' },
];

describe('packing list (#349)', () => {
  it('puts the trip items first, then mine, with ids that cannot clash', () => {
    const list = packList(base, [
      { id: 'e1', title: '  우산 ' },
      { id: 'e2', title: '' },
    ]);
    expect(list).toEqual([
      { id: 'pack:passport', text: '여권', mine: false },
      { id: 'pack:yen', text: '엔화', why: '작은 가게는 현금만', mine: false },
      { id: 'u:e1', text: '우산', mine: true, entryId: 'e1' },
    ]);
  });

  it('ticks and unticks under the course "packed" key, leaving days alone', () => {
    const course = { '2027-01-12': ['nagoya-castle'] };
    const once = togglePacked(course, 'pack:passport');
    expect(packedOf(once)).toEqual(['pack:passport']);
    expect(once['2027-01-12']).toEqual(['nagoya-castle']);
    const twice = togglePacked(once, 'pack:passport');
    expect(packedOf(twice)).toEqual([]);
    expect('packed' in twice).toBe(false);
  });

  it('counts only ticks of items still on the list', () => {
    const list = packList(base, []);
    expect(packProgress(list, { packed: ['pack:passport', 'u:gone'] })).toEqual({
      done: 1,
      total: 2,
    });
  });

  it('gives the Nagoya trip a starter list with unique ids', () => {
    const items = NAGOYA_2027.packing ?? [];
    expect(items.length).toBeGreaterThanOrEqual(8);
    expect(new Set(items.map((i) => i.id)).size).toBe(items.length);
    for (const i of items) expect(i.id).toMatch(/^[a-z0-9-]{1,30}$/);
  });
});
