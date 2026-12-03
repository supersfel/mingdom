/**
 * Can this phone fold? Fold mode needs to know, even when the game starts folded shut.
 *
 * - `foldable`: the model is a book-style foldable (Galaxy Z Fold SM-F9xx, Pixel Fold, …)
 * - `plain`: it surely cannot fold (iPhone, iPad, a computer without a touch screen)
 * - `unknown`: an ordinary-looking Android phone. The game then asks once.
 */
export type DeviceKind = 'foldable' | 'plain' | 'unknown';

export interface DeviceHints {
  ua: string;
  touchPoints: number;
  /** From User-Agent Client Hints (Chrome, Samsung Internet), when available. */
  model?: string | undefined;
}

// Galaxy Z Fold (SM-F9xx; the Flip is SM-F7xx and folds the other way), anything named Fold,
// Honor Magic V, OPPO Find N, OnePlus Open (CPH2551).
const FOLD_MODEL = /SM-F9\d\d|fold|magic ?v\d|find ?n\d?\b|CPH2551/i;

export function guessDevice({ ua, touchPoints, model }: DeviceHints): DeviceKind {
  if (FOLD_MODEL.test(model ?? '') || FOLD_MODEL.test(ua)) return 'foldable';
  if (/iPhone|iPad|iPod/.test(ua)) return 'plain';
  // An iPad asks for the desktop site and says "Macintosh"; a Mac has no touch screen either way.
  if (/Macintosh/.test(ua)) return 'plain';
  if (!(touchPoints > 0)) return 'plain';
  return 'unknown';
}
