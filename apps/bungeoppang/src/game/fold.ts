/**
 * Turns browser signals into "is the lid (the fold) closed?".
 *
 * An unfolded Galaxy Z Fold is ~880px wide; folding it shut moves the page to the narrow cover
 * screen or into the background. A phone that has never been wide cannot be detected this way,
 * so the game shows a lid button instead (the button always works, also as a simulator).
 */
export const WIDE_MIN_PX = 600;

export interface FoldState {
  closed: boolean;
  /** True once the screen has been wide, i.e. folding can be seen as a size change. */
  canDetect: boolean;
  wide: boolean;
  hidden: boolean;
  /** Baking: going to the background then counts as closing the lid. */
  armed: boolean;
  /** When the phone was really unfolded (the lid opens a moment later, once the screen settles). */
  openedAt?: number;
}

export type FoldEvent =
  | { type: 'size'; width: number }
  | { type: 'visibility'; hidden: boolean }
  | { type: 'posture'; folded: boolean }
  | { type: 'manual'; closed: boolean }
  | { type: 'arm'; armed: boolean }
  /** Learned that this phone folds (its model, or the player said so). */
  | { type: 'foldable' };

/**
 * `knownFoldable`: this phone has shown the wide (unfolded) screen before, so a narrow start
 * means it is folded shut right now, not a plain phone.
 */
export function initialFold(width: number, knownFoldable = false): FoldState {
  const wide = width >= WIDE_MIN_PX;
  const canDetect = wide || knownFoldable;
  return { closed: canDetect && !wide, canDetect, wide, hidden: false, armed: false };
}

function patch(s: FoldState, next: Partial<FoldState>): FoldState {
  for (const key of Object.keys(next) as (keyof FoldState)[]) {
    if (s[key] !== next[key]) return { ...s, ...next };
  }
  return s;
}

export function foldReducer(s: FoldState, e: FoldEvent): FoldState {
  switch (e.type) {
    case 'size': {
      const wide = e.width >= WIDE_MIN_PX;
      if (wide) return patch(s, { wide, canDetect: true, closed: false });
      return patch(s, { wide, closed: s.canDetect ? true : s.closed });
    }
    case 'visibility':
      if (e.hidden)
        return patch(s, { hidden: true, closed: s.armed && s.canDetect ? true : s.closed });
      // Back in front: on the wide screen the fold is open again; on the cover screen it is not.
      return patch(s, {
        hidden: false,
        closed: s.canDetect && !s.wide ? true : s.wide ? false : s.closed,
      });
    case 'posture':
      return patch(s, { closed: e.folded });
    case 'manual':
      return patch(s, { closed: e.closed });
    case 'arm':
      return patch(s, { armed: e.armed });
    case 'foldable':
      // Narrow and in front: it was started on the cover screen, i.e. folded shut.
      if (s.canDetect) return s;
      return patch(s, { canDetect: true, closed: !s.wide && !s.hidden ? true : s.closed });
  }
}
