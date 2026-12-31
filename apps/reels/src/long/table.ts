/**
 * A table drawn row by row (#1148): what a rule lists, and the row that is not in it.
 * Photos cannot show something missing; an empty dashed row can.
 */
export interface TableChart {
  kind: 'table';
  title: string;
  /** A row without a value is the missing one: dashed, gold, empty. */
  rows: { name: string; value?: string }[];
}

const MIN_ROWS = 2;
const MAX_ROWS = 6;
/** Characters that fit a cell at the largest size. */
const MAX_CELL = 12;
/** Room for the rows between the title and the subtitle. */
const ROOM = 640;

export interface TableLayout {
  /** Of a row with its gap, in px. */
  height: number;
  /** Of the letters, in px. */
  size: number;
  /** When each row comes up, in seconds. */
  at: number[];
}

export function tableLayout(rows: number): TableLayout {
  const height = Math.min(130, Math.floor(ROOM / rows));
  return {
    height,
    size: Math.min(58, Math.floor(height * 0.5)),
    // All up by 1.5 s, like the keys and the briquette holes.
    at: Array.from({ length: rows }, (_, i) => 0.15 + i * (1.1 / rows)),
  };
}

export function tableError(c: Record<string, unknown>): string | null {
  const rows = (Array.isArray(c.rows) ? c.rows : []) as Record<string, unknown>[];
  const cell = (v: unknown) => typeof v === 'string' && v.trim().length > 0 && v.length <= MAX_CELL;
  const ok =
    typeof c.title === 'string' &&
    c.title.trim().length > 0 &&
    rows.length >= MIN_ROWS &&
    rows.length <= MAX_ROWS &&
    rows.every((r) => cell(r?.name) && (r.value === undefined || cell(r.value))) &&
    rows.some((r) => r.value !== undefined);
  return ok
    ? null
    : `table chart에는 title과 칸 ${MIN_ROWS}~${MAX_ROWS}개가 필요해요: {"name": "지름", "value": "150mm"} (${MAX_CELL}자까지, value를 빼면 없는 칸)`;
}
