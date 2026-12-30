/**
 * A circle and a name on one part of a photo (#1093): the well-doing "why is it built that way"
 * channels point at the very part they talk about. Spots are in the photo's own percentages, so
 * they stay put however the frame crops or zooms it.
 */
export interface PhotoMark {
  /** Across, then down, in the whole photo: "40% 60%". */
  at: string;
  text: string;
}

/** A point in a picture: across, then down. */
export const SPOT = /^(\d{1,2}|100)% (\d{1,2}|100)%$/;
/** Longest name: it is read while the voice goes on. */
export const MARK_MAX = 14;

const point = (s: string) => s.split(' ').map((x) => parseFloat(x) / 100) as [number, number];

export function markError(m: unknown): string | null {
  const { at, text } = (m ?? {}) as Record<string, unknown>;
  const ok =
    typeof at === 'string' &&
    SPOT.test(at) &&
    typeof text === 'string' &&
    text.trim().length > 0 &&
    text.length <= MARK_MAX;
  return ok
    ? null
    : `mark는 {"at": "40% 60%", "text": "이름"}으로 적어요 (이름은 ${MARK_MAX}자까지)`;
}

export interface MarkView {
  box: { width: number; height: number };
  /** The photo's width over its height. */
  ratio: number;
  /** Shown whole (contain) rather than filling the box (cover). */
  whole: boolean;
  /** The photo's object-position; the middle when not given. */
  focus: string | undefined;
  /** Where the zoom grows from. */
  origin: string;
  scale: number;
  spot: string;
}

/** Where the spot is in the box right now, in pixels; null when the zoom has pushed it out. */
export function markOnScreen(v: MarkView): { x: number; y: number } | null {
  const { width, height } = v.box;
  const byHeight = height * v.ratio;
  const w = v.whole ? Math.min(width, byHeight) : Math.max(width, byHeight);
  const h = w / v.ratio;
  const [fx, fy] = point(v.focus ?? '50% 50%');
  const [ox, oy] = point(v.origin);
  const [sx, sy] = point(v.spot);
  const grow = (p: number, o: number) => o + (p - o) * v.scale;
  const x = grow((width - w) * fx + w * sx, width * ox);
  const y = grow((height - h) * fy + h * sy, height * oy);
  return x < 0 || y < 0 || x > width || y > height ? null : { x, y };
}
