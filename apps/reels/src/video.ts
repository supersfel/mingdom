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

/** The big hook line before it shrinks into the title bar: font size, line height and box width. */
export const HOOK_TEXT = {
  size: 124,
  lineHeight: 1.15,
  width: VIDEO.width - SAFE.left - SAFE.right + 60,
};

/** Width in em at the hook's tight letter spacing: Hangul 0.85, a space 0.3, else 0.6. */
function emWidth(text: string): number {
  let em = 0;
  for (const ch of text) em += /[가-힣]/.test(ch) ? 0.85 : ch === ' ' ? 0.3 : 0.6;
  return em;
}

/**
 * How many lines the big hook wraps to: word by word, like word-break: keep-all. Measured against
 * real renders (#556): 「한 달째 집에서 말 / 안 하는 남편」, 「8년 연락 없던 / 동창이 청첩장 보낸 / 이유는 따로 있었다」.
 */
export function hookLines(text: string): number {
  const max = HOOK_TEXT.width / HOOK_TEXT.size;
  let lines = 1;
  let line = 0;
  for (const word of text.trim().split(/\s+/)) {
    const w = emWidth(word);
    if (line > 0 && line + emWidth(' ') + w > max) {
      lines += 1;
      line = w;
    } else line += (line > 0 ? emWidth(' ') : 0) + w;
  }
  return lines;
}

/**
 * Where the opening drawing and the big hook line go (#556): the pair is centred in the safe
 * area, the drawing as big as the hook's line count leaves room for. Before this the drawing sat
 * at a fixed 300–960 and left ~200px of the safe area empty under a two-line hook.
 */
export function hookLayout(text: string) {
  const { size, lineHeight } = HOOK_TEXT;
  // keep-all wraps whole words, so a line holds a little less than the full width.
  const lines = hookLines(text);
  const hookHeight = lines * size * lineHeight;
  const top = SAFE.top;
  const room = VIDEO.height - SAFE.bottom - top;
  const gap = 48;
  const pad = 30;
  const artHeight = Math.round(Math.min(760, Math.max(240, room - hookHeight - gap - 2 * pad)));
  const artWidth = Math.min(880, Math.round(artHeight * 1.21));
  const artTop = Math.round(top + Math.max(0, (room - (artHeight + gap + hookHeight)) / 2));
  return {
    artTop,
    artHeight,
    artWidth,
    artLeft: Math.round((VIDEO.width - artWidth) / 2),
    hookTop: artTop + artHeight + gap,
    hookHeight,
  };
}
