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

import { parseAmount, parseSpend, spendBody, sumTotals, moneyText, moneyLine } from './spend.ts';
describe('원이든 엔이든 (사용자 2026-12-14)', () => {
  it('reads the currency from what was typed, else uses the chosen one', () => {
    expect(parseAmount('1200', 'JPY')).toEqual({ cur: 'JPY', n: 1200 });
    expect(parseAmount('1200', 'KRW')).toEqual({ cur: 'KRW', n: 1200 });
    expect(parseAmount('12만원', 'JPY')).toEqual({ cur: 'KRW', n: 120000 });
    expect(parseAmount('41만 4천', 'KRW')).toEqual({ cur: 'KRW', n: 414000 });
    expect(parseAmount('₩207,004', 'JPY')).toEqual({ cur: 'KRW', n: 207004 });
    expect(parseAmount('¥3,500', 'KRW')).toEqual({ cur: 'JPY', n: 3500 });
    expect(parseAmount('3500엔', 'KRW')).toEqual({ cur: 'JPY', n: 3500 });
    expect(parseAmount('abc', 'KRW')).toBeNull();
    expect(parseAmount('0', 'KRW')).toBeNull();
  });
  it('stores won with ₩ and keeps old yen bodies', () => {
    expect(spendBody({ cur: 'KRW', n: 120000 })).toBe('₩120000');
    expect(spendBody({ cur: 'JPY', n: 1200 })).toBe('1200');
    expect(parseSpend('₩120000')).toEqual({ cur: 'KRW', n: 120000 });
    expect(parseSpend('1200')).toEqual({ cur: 'JPY', n: 1200 });
  });
  it('adds yen and won apart, and shows one won figure when the rate is known', () => {
    const t = sumTotals([
      { kind: 'spend', scope: 'trip', body: '₩414000', title: '항공권' },
      { kind: 'spend', scope: '2027-01-12', body: '1000', title: '식사' },
    ]);
    expect(t.total).toEqual({ jpy: 1000, krw: 414000 });
    expect(t.byDay['2027-01-12']).toEqual({ jpy: 1000, krw: 0 });
    expect(moneyText(t.total, 9)).toEqual({ big: '약 423,000원', small: '¥1,000 + 414,000원' });
    // 원이 먼저, 엔은 괄호에 (사용자 2026-12-14 "엔으로 입력해도 원으로 보이게")
    expect(moneyText({ jpy: 1000, krw: 0 }, 9)).toEqual({ big: '약 9,000원', small: '¥1,000' });
    expect(moneyLine({ cur: 'JPY', n: 1800 }, 9.3)).toBe('약 16,700원 (¥1,800)');
    expect(moneyLine({ cur: 'KRW', n: 15000 }, 9.3)).toBe('15,000원');
    expect(moneyLine({ cur: 'JPY', n: 1800 }, null)).toBe('¥1,800');
    expect(moneyText({ jpy: 0, krw: 5000 }, null)).toEqual({ big: '5,000원', small: '' });
    expect(moneyText(t.total, null)).toEqual({ big: '¥1,000 + 414,000원', small: '' });
  });
});

describe('nothing spent yet', () => {
  it('shows 0원, not ¥0', () => {
    expect(moneyText({ jpy: 0, krw: 0 }, 9)).toEqual({ big: '0원', small: '' });
  });
});
