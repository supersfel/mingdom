/**
 * A coal briquette seen from above (#1093): how many holes, and in which rings. Free photos show
 * only the 22- and 25-hole ones, so the older 9- and 19-hole ones are drawn.
 */
export interface HolesChart {
  kind: 'holes';
  items: { rings: number[]; label: string }[];
}

/** Hole radius, the briquette's own radius being 1. */
export const HOLE = 0.085;
/** How far out each ring sits: the outermost near the rim, the others evenly inside it. */
const RIM = 0.76;
const MAX_ITEMS = 3;
/** More than this and the outer holes touch. */
const MAX_IN_RING = 18;

/** Hole centres from the middle out, in briquette radii. */
export function holesOf(rings: number[]): { x: number; y: number; ring: number }[] {
  return rings.flatMap((n, ring) => {
    const r = rings.length > 1 ? (RIM * ring) / (rings.length - 1) : 0;
    return Array.from({ length: n }, (_, i) => {
      const a = (2 * Math.PI * i) / n - Math.PI / 2;
      return ring === 0 ? { x: 0, y: 0, ring } : { x: r * Math.cos(a), y: r * Math.sin(a), ring };
    });
  });
}

export function holesError(c: Record<string, unknown>): string | null {
  const items = (Array.isArray(c.items) ? c.items : []) as Record<string, unknown>[];
  const ok = items.every((i) => {
    const rings = (Array.isArray(i?.rings) ? i.rings : []) as unknown[];
    return (
      typeof i?.label === 'string' &&
      i.label.trim().length > 0 &&
      rings.length >= 1 &&
      rings.length <= 3 &&
      rings[0] === 1 &&
      rings.every((n) => Number.isInteger(n) && Number(n) > 0 && Number(n) <= MAX_IN_RING)
    );
  });
  return ok && items.length >= 1 && items.length <= MAX_ITEMS
    ? null
    : `holes chart에는 연탄 1~${MAX_ITEMS}개가 필요해요: {"rings": [1, 7, 14], "label": "이름"} (가운데는 1, 고리마다 ${MAX_IN_RING}개까지)`;
}
