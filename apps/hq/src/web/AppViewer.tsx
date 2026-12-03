import { useEffect, useRef } from 'react';

export interface ViewedApp {
  name: string;
  url: string;
}

const MAX_STEPS = 10;
const MAX_MS = 1_000;

/**
 * Apps shown in a frame cannot vibrate the phone (browsers block it for embedded pages), so they
 * ask mingdom by message. Only apps we opened, only this one message, only short patterns.
 */
export function vibrateFromApp(
  event: MessageEvent,
  allowedOrigins: readonly string[],
  vibrate: (pattern: number[]) => unknown,
) {
  if (!allowedOrigins.includes(event.origin)) return;
  const data: unknown = event.data;
  if (typeof data !== 'object' || data === null) return;
  const { type, pattern } = data as Record<string, unknown>;
  if (type !== 'mingdom:vibrate' || !Array.isArray(pattern)) return;
  if (!pattern.every((n) => typeof n === 'number' && Number.isFinite(n))) return;
  vibrate(
    (pattern as number[])
      .slice(0, MAX_STEPS)
      .map((n) => Math.round(Math.min(MAX_MS, Math.max(0, n)))),
  );
}

const originOf = (url: string) => {
  try {
    return new URL(url).origin;
  } catch {
    return '';
  }
};

/**
 * One of "내 앱" opened inside mingdom, full screen, instead of a browser tab with an address bar.
 * The phone's back button (or the small pill at the top) comes back to mingdom.
 */
export function AppViewer({ app, onClose }: { app: ViewedApp; onClose: () => void }) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  // A history entry for the viewer, so the back gesture closes it instead of leaving mingdom.
  useEffect(() => {
    window.history.pushState({ mingdomViewer: true }, '');
    const onPop = () => closeRef.current();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeRef.current();
    };
    window.addEventListener('popstate', onPop);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('keydown', onKey);
      // Closed with the button: drop the entry we added.
      if ((window.history.state as { mingdomViewer?: boolean } | null)?.mingdomViewer)
        window.history.back();
    };
  }, []);

  // The dashboard behind must not scroll (or show its scrollbar) while an app is open.
  useEffect(() => {
    const before = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = before;
    };
  }, []);

  useEffect(() => {
    const allowed = [originOf(app.url)];
    const onMessage = (e: MessageEvent) =>
      vibrateFromApp(
        e,
        allowed,
        (p) => typeof navigator.vibrate === 'function' && navigator.vibrate(p),
      );
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [app.url]);

  return (
    <div className="viewer" role="dialog" aria-modal="true" aria-label={app.name}>
      <iframe
        className="viewer__frame"
        src={app.url}
        title={app.name}
        allow="fullscreen; autoplay; screen-wake-lock"
        sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads"
        referrerPolicy="no-referrer"
      />
      <button
        type="button"
        className="viewer__close"
        aria-label="mingdom으로 돌아가기"
        onClick={onClose}
      >
        <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden>
          <path
            d="M6 6l12 12M18 6 6 18"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        </svg>
        mingdom
      </button>
    </div>
  );
}
