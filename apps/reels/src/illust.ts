/**
 * いらすとや (irasutoya.com) illustrations for reels (#316, 사용자 2026-12-08 "일본 무료 그 엄청
 * 다양한 거, 교과서에도 나오고 — 그걸 활용해도"). Stock photos kept missing the topic; this site has a
 * plain, friendly drawing for almost any everyday situation.
 *
 * Its rules (irasutoya.com/p/terms.html, /p/faq.html, read 2026-12-08):
 * - free for commercial use up to 20 illustrations per product; a video counts as one product
 *   (the same illustration used twice counts once) → we stay at MAX_PICS per reel;
 * - edits are fine as long as the original is still recognisable (we only scale and place them);
 * - no redistributing the illustrations themselves (they live only inside the rendered video,
 *   never in the repo or a release asset);
 * - credit is optional; when given, "いらすとや".
 * Search words must be Japanese (the site is in Japanese), e.g. "騒音", "鍵の束", "姑".
 */

export interface Illust {
  title: string;
  /** Image url on the site's own image host (thumbnail size as listed). */
  url: string;
}

/** At most this many pictures in one reel (the site allows 20 per video). */
export const MAX_PICS = 12;
export const ILLUST_CREDIT = '일러스트: いらすとや';
const HOST = 'https://blogger.googleusercontent.com/';

/** Hiragana, katakana or CJK ideographs (Korean Hangul is not). */
export const isJapanese = (q: string) => /[぀-ヿ㐀-鿿]/.test(q);

export function illustSearchUrl(query: string): string {
  const u = new URL('https://www.irasutoya.com/feeds/posts/summary');
  u.searchParams.set('q', query);
  u.searchParams.set('alt', 'json');
  u.searchParams.set('max-results', '8');
  return u.href;
}

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null;

/** Titles and image urls from the site's Blogger JSON feed. */
export function parseIllustFeed(body: unknown): Illust[] {
  const feed = isObj(body) && isObj(body.feed) ? body.feed : null;
  const entries = feed && Array.isArray(feed.entry) ? feed.entry : [];
  return entries.filter(isObj).flatMap((e) => {
    const title = isObj(e.title) && typeof e.title.$t === 'string' ? e.title.$t : '';
    const thumb = isObj(e.media$thumbnail) ? e.media$thumbnail.url : undefined;
    if (!title || typeof thumb !== 'string' || !thumb.startsWith(HOST)) return [];
    return [{ title, url: thumb }];
  });
}

/** One single illustration: skips "いろいろな…" collection pages and ones already in the reel. */
export function pickIllust(list: Illust[], used: Set<string> = new Set()): Illust | undefined {
  return list.find(
    (i) => !i.title.startsWith('いろいろな') && !/\/thumbnail_/.test(i.url) && !used.has(i.url),
  );
}

/** Blogger serves any width: /s72-c/ (72 px cropped) → /s800/. */
export const bigIllustUrl = (url: string) => url.replace(/\/s\d+(-c)?\//, '/s800/');
