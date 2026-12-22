import { useLayoutEffect, useRef } from 'react';

/**
 * Calls `follow` whenever the #part of the address changes (a notification tapped while the app
 * is open). Listening starts as the screen is committed, not after it is painted, and a change
 * that slipped in between render and listening is followed too, so no tap is lost (#723).
 */
export function useHashChange(follow: () => void): void {
  const latest = useRef(follow);
  latest.current = follow;
  const rendered = useRef(window.location.hash);
  useLayoutEffect(() => {
    const onChange = () => latest.current();
    window.addEventListener('hashchange', onChange);
    if (window.location.hash !== rendered.current) onChange();
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
}
