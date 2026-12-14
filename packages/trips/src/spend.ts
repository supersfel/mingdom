/**
 * Trip spending (#355): amounts in yen, saved as `spend` entries (scope = date, body = yen),
 * shown with an approximate won amount from the ECB rate on frankfurter.dev (free, no key).
 */
export const RATE_SOURCE = 'https://frankfurter.dev/';
export const rateUrl = 'https://api.frankfurter.dev/v1/latest?from=JPY&to=KRW';
export const SPEND_MAX = 99_999_999;

/** "¥1,200", "1200엔", "１２００" → 1200; anything else (0, decimals, words) → null. */
export function parseYen(input: string): number | null {
  const ascii = input.replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0));
  const digits = ascii.replace(/[\s,¥￥]|엔|円/g, '');
  if (!/^\d{1,8}$/.test(digits)) return null;
  const n = Number(digits);
  return n > 0 && n <= SPEND_MAX ? n : null;
}

export function spendTotals(
  entries: readonly { kind: string; scope: string; body: string; title?: string }[],
): {
  byDay: Record<string, number>;
  /** By what it was for (식사, 교통 …); untitled is 기타 (#388). */
  byKind: Record<string, number>;
  total: number;
} {
  const byDay: Record<string, number> = {};
  const byKind: Record<string, number> = {};
  let total = 0;
  for (const e of entries) {
    if (e.kind !== 'spend') continue;
    const yen = parseYen(e.body);
    if (yen === null) continue;
    byDay[e.scope] = (byDay[e.scope] ?? 0) + yen;
    const kind = e.title || '기타';
    byKind[kind] = (byKind[kind] ?? 0) + yen;
    total += yen;
  }
  return { byDay, byKind, total };
}

export const yenText = (yen: number) => `¥${yen.toLocaleString('en-US')}`;

/** Rounded to 100 won: it is an estimate, not a bank statement. */
export const wonText = (yen: number, rate: number) =>
  `약 ${(Math.round((yen * rate) / 100) * 100).toLocaleString('en-US')}원`;

export function parseRate(json: unknown): { rate: number; date: string } | null {
  const x = json as { date?: unknown; rates?: { KRW?: unknown } } | null;
  const rate = x?.rates?.KRW;
  if (typeof rate !== 'number' || !Number.isFinite(rate) || rate <= 0) return null;
  if (typeof x?.date !== 'string') return null;
  return { rate, date: x.date };
}

/** 원이든 엔이든 (사용자 2026-12-14). Yen bodies stay plain digits; won ones start with ₩. */
export type Currency = 'JPY' | 'KRW';
export interface Money {
  cur: Currency;
  n: number;
}
export const KRW_MAX = 999_999_999;

/** "12만원", "41만 4천", "₩207,004", "¥3,500", "3500엔", or a bare number in the chosen currency. */
export function parseAmount(input: string, chosen: Currency): Money | null {
  const ascii = input
    .replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/[\s,]/g, '');
  const cur: Currency = /[₩원]|won|krw/i.test(ascii)
    ? 'KRW'
    : /[¥￥엔円]|yen|jpy/i.test(ascii)
      ? 'JPY'
      : /만|천/.test(ascii)
        ? 'KRW'
        : chosen;
  const core = ascii.replace(/[₩¥￥원엔円]|won|krw|yen|jpy/gi, '');
  let n: number;
  const korean = /^(?:(\d+)만)?(?:(\d+)천)?(\d+)?$/.exec(core);
  if (/[만천]/.test(core) && korean) {
    n = Number(korean[1] ?? 0) * 10_000 + Number(korean[2] ?? 0) * 1_000 + Number(korean[3] ?? 0);
  } else if (/^\d{1,10}$/.test(core)) n = Number(core);
  else return null;
  const max = cur === 'KRW' ? KRW_MAX : SPEND_MAX;
  return n > 0 && n <= max ? { cur, n } : null;
}

export const spendBody = (m: Money) => (m.cur === 'KRW' ? `₩${m.n}` : String(m.n));

export function parseSpend(body: string): Money | null {
  const won = /^₩([1-9]\d{0,8})$/.exec(body);
  if (won) return { cur: 'KRW', n: Number(won[1]) };
  const yen = parseYen(body);
  return yen === null ? null : { cur: 'JPY', n: yen };
}

export interface Sum {
  jpy: number;
  krw: number;
}

export function sumTotals(
  entries: readonly { kind: string; scope: string; body: string; title?: string }[],
): { byDay: Record<string, Sum>; byKind: Record<string, Sum>; total: Sum } {
  const byDay: Record<string, Sum> = {};
  const byKind: Record<string, Sum> = {};
  const total: Sum = { jpy: 0, krw: 0 };
  const put = (s: Sum, m: Money) => (m.cur === 'KRW' ? (s.krw += m.n) : (s.jpy += m.n));
  for (const e of entries) {
    if (e.kind !== 'spend') continue;
    const m = parseSpend(e.body);
    if (!m) continue;
    put((byDay[e.scope] ??= { jpy: 0, krw: 0 }), m);
    put((byKind[e.title || '기타'] ??= { jpy: 0, krw: 0 }), m);
    put(total, m);
  }
  return { byDay, byKind, total };
}

const won = (n: number) => `${n.toLocaleString('en-US')}원`;

/** One figure to read first, and the detail under it. */
export function moneyText(s: Sum, rate: number | null): { big: string; small: string } {
  if (!s.krw && !s.jpy) return { big: '0원', small: '' };
  if (!s.krw)
    return rate && s.jpy
      ? { big: wonText(s.jpy, rate), small: yenText(s.jpy) }
      : { big: yenText(s.jpy), small: '' };
  if (!s.jpy) return { big: won(s.krw), small: '' };
  const both = `${yenText(s.jpy)} + ${won(s.krw)}`;
  if (!rate) return { big: both, small: '' };
  return { big: `약 ${won(Math.round((s.jpy * rate + s.krw) / 1000) * 1000)}`, small: both };
}

/** One amount on one line, 원 first: "약 16,700원 (¥1,800)"; yen alone until the rate is known. */
export function moneyLine(m: Money, rate: number | null): string {
  if (m.cur === 'KRW') return won(m.n);
  return rate ? `${wonText(m.n, rate)} (${yenText(m.n)})` : yenText(m.n);
}

/** For bars: a sum as won when the rate is known, else yen-equivalent ordering by yen. */
export const sumValue = (s: Sum, rate: number | null) =>
  rate ? s.jpy * rate + s.krw : s.jpy + s.krw;
