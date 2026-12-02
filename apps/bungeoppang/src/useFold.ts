import { useEffect, useReducer } from 'react';
import { foldReducer, initialFold, type FoldEvent, type FoldState } from './game/fold.ts';

interface PostureLike extends EventTarget {
  type: string;
}

/** Wires window size, page visibility and (when available) device posture into the fold state. */
export function useFold(): [FoldState, (event: FoldEvent) => void] {
  const [state, dispatch] = useReducer(foldReducer, undefined, () =>
    initialFold(typeof window === 'undefined' ? 0 : window.innerWidth),
  );

  useEffect(() => {
    let frame = 0;
    const onResize = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => dispatch({ type: 'size', width: window.innerWidth }));
    };
    const onVisibility = () => dispatch({ type: 'visibility', hidden: document.hidden });
    const posture = (navigator as Navigator & { devicePosture?: PostureLike }).devicePosture;
    const onPosture = () =>
      posture && dispatch({ type: 'posture', folded: posture.type === 'folded' });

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

  return [state, dispatch];
}
