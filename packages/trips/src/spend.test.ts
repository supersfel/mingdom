import { describe, expect, it } from 'vitest';
import { parseRate, parseYen, rateUrl, spendTotals, wonText, yenText } from './spend.ts';

describe('spending by kind (#388)', () => {
  it('adds up each kind, untitled ones as 기타', () => {
    const t = spendTotals([
      { kind: 'spend', scope: '2027-01-12', title: '식사', body: '1200' },
      { kind: 'spend', scope: '2027-01-13', title: '식사', body: '800' },
      { kind: 'spend', scope: '2027-01-13', title: '', body: '300' },
    ]);
    expect(t.byKind).toEqual({ 식사: 2000, 기타: 300 });
  });
});

describe('trip spending (#355)', () => {
  it('reads amounts the way people type them', () => {
    expect(parseYen('1200')).toBe(1200);
    expect(parseYen(' ¥1,200 ')).toBe(1200);
    expect(parseYen('1200엔')).toBe(1200);
    expect(parseYen('１２００')).toBe(1200);
    expect(parseYen('0')).toBeNull();
    expect(parseYen('12.5')).toBeNull();
    expect(parseYen('abc')).toBeNull();
    expect(parseYen('123456789')).toBeNull();
  });

  it('adds up per day and for the whole trip, skipping junk', () => {
    const t = spendTotals([
      { kind: 'spend', scope: '2027-01-12', body: '1200' },
      { kind: 'spend', scope: '2027-01-12', body: '800' },
      { kind: 'spend', scope: '2027-01-13', body: '5000' },
      { kind: 'spend', scope: '2027-01-13', body: 'x' },
      { kind: 'note', scope: '2027-01-13', body: '999' },
    ]);
    expect(t).toEqual({
      byDay: { '2027-01-12': 2000, '2027-01-13': 5000 },
      byKind: { 기타: 7000 },
      total: 7000,
    });
  });

  it('writes yen and an approximate won amount', () => {
    expect(yenText(12000)).toBe('¥12,000');
    expect(wonText(3200, 8.2097)).toBe('약 26,300원');
    expect(wonText(30, 8.2097)).toBe('약 200원');
  });

  it('reads the ECB rate from frankfurter.dev', () => {
    expect(new URL(rateUrl).host).toBe('api.frankfurter.dev');
    expect(
      parseRate({ amount: 1, base: 'JPY', date: '2026-12-08', rates: { KRW: 8.2097 } }),
    ).toEqual({ rate: 8.2097, date: '2026-12-08' });
    expect(parseRate({ rates: {} })).toBeNull();
    expect(parseRate({ base: 'JPY', date: '2026-12-08', rates: { KRW: -1 } })).toBeNull();
  });
});
