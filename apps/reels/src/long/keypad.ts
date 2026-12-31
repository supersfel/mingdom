/**
 * Number keys drawn side by side (#1098): a phone and a calculator, or layouts no free photo shows.
 * The keys come up in counting order, so the eye sees one pad count down the page and the other up.
 */
export interface KeypadChart {
  kind: 'keypad';
  /** Rows from the top, a character per key: ["123", "456", "789", "*0#"]. A space is a gap. */
  items: { rows: string[]; label: string; /** Keys to pick out, "1" or "789". */ lit?: string }[];
}

export interface Key {
  key: string;
  row: number;
  /** From the left, in keys; a half when a short row is centred. */
  col: number;
  /** When it comes up: 1 to 9, then 0, then the signs. */
  order: number;
}

const ORDER = '1234567890*#';
const MAX_ITEMS = 3;
const MAX_ROWS = 9;
const ROW = /^[0-9*# ]{1,10}$/;

export const widthOf = (rows: string[]): number => Math.max(...rows.map((r) => r.length));

export function keysOf(rows: string[]): Key[] {
  const width = widthOf(rows);
  return rows.flatMap((r, row) =>
    [...r].flatMap((key, i) =>
      key === ' ' ? [] : [{ key, row, col: i + (width - r.length) / 2, order: ORDER.indexOf(key) }],
    ),
  );
}

export function keypadError(c: Record<string, unknown>): string | null {
  const items = (Array.isArray(c.items) ? c.items : []) as Record<string, unknown>[];
  const ok = items.every((i) => {
    const rows = (Array.isArray(i?.rows) ? i.rows : []) as unknown[];
    const keys = rows.join('');
    return (
      typeof i?.label === 'string' &&
      i.label.trim().length > 0 &&
      rows.length >= 1 &&
      rows.length <= MAX_ROWS &&
      rows.every((r) => typeof r === 'string' && ROW.test(r)) &&
      keys.trim().length > 0 &&
      (i.lit === undefined ||
        (typeof i.lit === 'string' && [...i.lit].every((k) => k !== ' ' && keys.includes(k))))
    );
  });
  return ok && items.length >= 1 && items.length <= MAX_ITEMS
    ? null
    : `keypad chart에는 숫자판 1~${MAX_ITEMS}개가 필요해요: {"rows": ["123", "456", "789", "*0#"], "label": "전화기", "lit": "1"} (한 줄 10개, ${MAX_ROWS}줄까지)`;
}
