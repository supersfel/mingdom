/** One reel: vertical full HD at 30 fps, like every short-form app expects. */
export const VIDEO = { width: 1080, height: 1920, fps: 30 } as const;

/**
 * Where the app's own buttons and captions sit on top of a reel (Instagram/Shorts/TikTok overlap):
 * keep important text out of these margins.
 */
export const SAFE = { top: 220, bottom: 420, left: 60, right: 160 } as const;

export const frames = (seconds: number) => Math.max(0, Math.round(seconds * VIDEO.fps));

/**
 * Font size for the hook once it has shrunk into the title bar (190px between the safe top and the
 * thread panel). One line when it fits at 52px+, else two lines at 54px: a 68px title wrapping to
 * two lines used to run under the panel (2026-12-11, "알림 300개" was cut).
 */
export function titleFontSize(text: string, width: number): number {
  let em = 0;
  for (const ch of text) em += /[가-힣]/.test(ch) ? 1 : ch === ' ' ? 0.3 : 0.62;
  const oneLine = width / Math.max(em, 1);
  return oneLine >= 52 ? Math.min(68, Math.floor(oneLine)) : 54;
}
