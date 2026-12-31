/**
 * A coal briquette cut in half (#1093): air comes in below, warms up and rises through the holes.
 * Without holes only the outside burns; stacked with the holes off, the air stops at the joint.
 */
export interface DraftItem {
  /** Holes on the cut, not in the whole briquette. 0 for a solid one. */
  holes: number;
  label: string;
  /** Two pieces, the fresh one on top: holes in line, or not. */
  stack?: 'match' | 'off';
}

export interface DraftChart {
  kind: 'draft';
  items: DraftItem[];
}

/** One piece in millimetres, as the coal law gives it. */
export const PIECE = { width: 150, height: 142 } as const;
const MAX_HOLES = 7;
const SPARKS = 4;
/** Seconds a spark takes to climb one piece. */
const CLIMB = 1.1;

const piecesOf = (d: DraftItem) => (d.stack ? 2 : 1);

/** The hole centres of each piece (0 below), across from the left. */
export function channelsOf(d: DraftItem): { piece: number; x: number }[] {
  const gap = PIECE.width / (d.holes + 1);
  return Array.from({ length: piecesOf(d) }, (_, piece) =>
    Array.from({ length: d.holes }, (_, i) => gap * (i + 1))
      // Half a gap over, minus the one that would open on the rim.
      .map((x) => (piece === 1 && d.stack === 'off' ? x + gap / 2 : x))
      .slice(0, piece === 1 && d.stack === 'off' ? -1 : undefined)
      .map((x) => ({ piece, x })),
  ).flat();
}

/** Where the rising sparks are at a time: across, and how far up from the bottom. */
export function sparksOf(d: DraftItem, seconds: number): { x: number; up: number }[] {
  const climb = PIECE.height * (d.stack === 'match' ? 2 : 1);
  const turn = seconds / (CLIMB * (climb / PIECE.height));
  return channelsOf(d)
    .filter((c) => c.piece === 0)
    .flatMap(({ x }, i) =>
      Array.from({ length: SPARKS }, (_, n) => ({
        x,
        // The channels keep out of step, or the sparks climb as one flat row.
        up: ((turn + n / SPARKS + i * 0.37) % 1) * climb,
      })),
    );
}

export function draftError(c: Record<string, unknown>): string | null {
  const items = (Array.isArray(c.items) ? c.items : []) as Record<string, unknown>[];
  const ok = items.every((i) => {
    const holes = i?.holes;
    return (
      typeof i?.label === 'string' &&
      i.label.trim().length > 0 &&
      Number.isInteger(holes) &&
      Number(holes) >= (i.stack === undefined ? 0 : 2) &&
      Number(holes) <= MAX_HOLES &&
      (i.stack === undefined || i.stack === 'match' || i.stack === 'off')
    );
  });
  return ok && items.length >= 1 && items.length <= 2
    ? null
    : `draft chart에는 자른 연탄 1~2개가 필요해요: {"holes": 5, "label": "이름"} (구멍 0~${MAX_HOLES}개, 두 장을 쌓으면 "stack": "match" 또는 "off")`;
}
