import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import {
  foldReducer,
  initialFold,
  WIDE_MIN_PX,
  type FoldEvent,
  type FoldState,
} from './game/fold.ts';

interface PostureLike extends EventTarget {
  type: string;
}

/**
 * How long the screen must look open before the lid opens. A real fold sends its signals in
 * odd orders (book posture → "continuous" → the cover-screen resize a moment later, or the
 * screen waking up before its size is known); opening is what ends the bake, so it waits.
 */
export const OPEN_SETTLE_MS = 400;

/** Set once this phone has shown the unfolded screen, so a later folded start is recognised. */
export const FOLDABLE_KEY = 'bungeoppang:foldable';

function knownFoldable(): boolean {
  try {
    return localStorage.getItem(FOLDABLE_KEY) === '1';
  } catch {
    return false;
  }
}

/** Wires window size, page visibility and (when available) device posture into the fold state. */
export function useFold(): [FoldState, (event: FoldEvent) => void] {
  const [state, dispatchRaw] = useReducer(foldReducer, undefined, () =>
    initialFold(typeof window === 'undefined' ? 0 : window.innerWidth, knownFoldable()),
  );
  const [shown, setShown] = useState<{ closed: boolean; openedAt?: number }>({
    closed: state.closed,
  });
  const closed = shown.closed;
  // The lid button means it: open right away instead of waiting for the screen to settle.
  const openNow = useRef(false);
  const dispatch = useCallback((event: FoldEvent) => {
    if (event.type === 'manual' && !event.closed) openNow.current = true;
    dispatchRaw(event);
  }, []);

  useEffect(() => {
    let frame = 0;
    const onResize = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => dispatchRaw({ type: 'size', width: window.innerWidth }));
    };
    const onVisibility = () => dispatchRaw({ type: 'visibility', hidden: document.hidden });
    const posture = (navigator as Navigator & { devicePosture?: PostureLike }).devicePosture;
    const onPosture = () =>
      posture && dispatchRaw({ type: 'posture', folded: posture.type === 'folded' });

    window.addEventListener('resize', onResize);
    document.addEventListener('visibilitychange', onVisibility);
    posture?.addEventListener('change', onPosture);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibility);
      posture?.removeEventListener('change', onPosture);
    };
  }, []);

  useEffect(() => {
    if (!state.wide) return;
    try {
      localStorage.setItem(FOLDABLE_KEY, '1');
    } catch {
      // storage blocked: a folded start looks like a plain phone
    }
  }, [state.wide]);

  // Closing shows at once; opening only after the open screen has held still for a moment.
  useEffect(() => {
    if (state.closed) {
      openNow.current = false;
      setShown({ closed: true });
      return;
    }
    if (openNow.current) {
      openNow.current = false;
      setShown({ closed: false, openedAt: Date.now() });
      return;
    }
    const openedAt = Date.now();
    const id = setTimeout(() => {
      // The cover screen may already be showing even though no resize has arrived yet.
      const width = window.innerWidth;
      if (state.canDetect && width < WIDE_MIN_PX) dispatchRaw({ type: 'size', width });
      else if (!document.hidden) setShown({ closed: false, openedAt });
    }, OPEN_SETTLE_MS);
    return () => clearTimeout(id);
  }, [state.closed, state.canDetect, state.hidden]);

  const out = useMemo(
    () =>
      state.closed === closed && shown.openedAt === undefined
        ? state
        : {
            ...state,
            closed,
            ...(shown.openedAt === undefined ? {} : { openedAt: shown.openedAt }),
          },
    [state, closed, shown.openedAt],
  );
  return [out, dispatch];
}
