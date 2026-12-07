import { loadFont } from '@remotion/fonts';
import bold from 'pretendard/dist/web/static/woff2/Pretendard-Bold.woff2';
import black from 'pretendard/dist/web/static/woff2/Pretendard-Black.woff2';
import extra from 'pretendard/dist/web/static/woff2/Pretendard-ExtraBold.woff2';

/**
 * Pretendard (SIL OFL, free for video): the heavy Korean gothic most hand-made reels use for titles
 * and captions. Bundled with the reel, so rendering needs no font downloads.
 */
export const FONT = 'Pretendard';

for (const [weight, url] of [
  ['700', bold],
  ['800', extra],
  ['900', black],
] as const) {
  void loadFont({ family: FONT, url, weight });
}
