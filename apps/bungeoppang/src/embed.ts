/** The mingdom app (hq) can show this game inside itself, full screen. */
export const HQ_ORIGIN = 'https://mingdom-hq.supersfel.workers.dev';

/**
 * Vibrates the phone. Inside mingdom the game is in a frame, where browsers ignore vibration,
 * so it asks mingdom to do it (only mingdom's origin receives the message).
 */
export function buzz(
  pattern: number[],
  win: Window = window,
  vibrate: (p: number[]) => unknown = (p) =>
    typeof navigator.vibrate === 'function' && navigator.vibrate(p),
) {
  if (win.parent && win.parent !== win) {
    win.parent.postMessage({ type: 'mingdom:vibrate', pattern }, HQ_ORIGIN);
    return;
  }
  vibrate(pattern);
}
