import { useEffect, useState } from 'react';

const canFullscreen = () =>
  typeof document !== 'undefined' &&
  document.fullscreenEnabled === true &&
  typeof document.documentElement.requestFullscreen === 'function';

/**
 * Fills the whole screen (no address bar) so the web version feels like an app.
 * Hidden where the browser has no Fullscreen API (e.g. iPhone Safari).
 */
export function FullscreenButton() {
  const [supported] = useState(canFullscreen);
  const [full, setFull] = useState(() => supported && document.fullscreenElement != null);

  useEffect(() => {
    if (!supported) return;
    const sync = () => setFull(document.fullscreenElement != null);
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, [supported]);

  if (!supported) return null;

  const toggle = () => {
    // The browser may refuse (no user gesture, policy); the button just stays as it is.
    const done = full
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    done.catch(() => undefined);
  };

  return (
    <button
      type="button"
      className="menu__btn menu__btn--icon"
      aria-label={full ? '전체화면 끄기' : '전체화면'}
      onClick={toggle}
    >
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden focusable="false">
        <path
          d={
            full
              ? 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5'
              : 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'
          }
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}
