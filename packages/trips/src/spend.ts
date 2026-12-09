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
