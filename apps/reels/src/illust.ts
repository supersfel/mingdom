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
  /** The post's short description and labels, to check it really is about the search word (#538). */
  text?: string;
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
    const summary = isObj(e.summary) && typeof e.summary.$t === 'string' ? e.summary.$t.trim() : '';
    const labels = Array.isArray(e.category)
      ? e.category.flatMap((c) => (isObj(c) && typeof c.term === 'string' ? [c.term] : []))
      : [];
    return [{ title, url: thumb, text: [summary, ...labels].join(' ') }];
  });
}

/**
 * One single illustration: skips "いろいろな…" collection pages and ones already in the reel.
 * With the search word, the site's fuzzy search is not trusted (#538: "一人旅" brought a VR dinner):
 * every word must be in the title, description or labels, and a title match wins.
 */
export function pickIllust(
  list: Illust[],
  used: Set<string> = new Set(),
  query?: string,
): Illust | undefined {
  const single = list.filter(
    (i) =>
      !i.title.startsWith('いろいろな') &&
      // "…のイラスト文字": the post is Japanese lettering, unreadable in a Korean reel (#550)
      !i.title.endsWith('イラスト文字') &&
      // Greeting-card forms are a page of text (#741: "引越し")
      !i.title.includes('テンプレート') &&
      !LETTERED.test(i.url) &&
      !/\/thumbnail_/.test(i.url) &&
      !used.has(i.url),
  );
  const words = query?.split(/\s+/).filter(Boolean) ?? [];
  if (!words.length) return single[0];
  const has = (hay: string) => words.every((w) => hay.includes(w));
  const pick = (list: Illust[]) =>
    list
      .map((i, n) => ({ i, n, cost: variantCost(i, words) }))
      .sort((a, b) => a.cost - b.cost || a.n - b.n)[0]?.i;
  return (
    pick(single.filter((i) => has(i.title))) ??
    pick(single.filter((i) => has(`${i.title} ${i.text ?? ''}`)))
  );
}

/**
 * Drawings that are big Japanese letters, told by the file name when the title does not say so
 * (#741): signs (message_), lettering (text_), card forms (frame_), and the "引越" truck.
 */
const LETTERED = /\/(?:(?:message|text|frame)_[^/]*|car_truck_hikkoshi\.png)$/;

/** School or child variants (#550): our stories are about grown-ups unless the search says so. */
const YOUNG = /学生|生徒|子供|子ども|こども|学校|制服/;
/** Pictures with Japanese writing: documents, signs, quoted messages, のし紙 gift labels (#741). */
const WRITING = /書類|メッセージ|文字|のし紙|書かれた/;
const KANJI = /[㐀-鿿]/;
/** A search about children or school keeps those variants (子育て, 幼稚園, 学生…). */
const KID_WORD = /子|こども|学|園|生徒|制服/;

/**
 * Among pictures that all match the search, how far each one is from what a reel wants (#550):
 * 2026-12-16 "無視" opened a husband's story with pupils in uniform, "反省" showed a page of
 * Japanese writing (反省文) while 反省・後悔 was right there.
 */
function variantCost(i: Illust, words: string[]): number {
  const all = `${i.title} ${i.text ?? ''}`;
  const young = YOUNG.test(all) && !words.some((w) => KID_WORD.test(w));
  const writing = WRITING.test(i.text ?? '') || i.title.includes('「');
  // "反省" inside "反省文": the word runs on into a longer one, a different thing.
  const partial = words.some((w) => {
    const at = i.title.indexOf(w);
    return at >= 0 && KANJI.test(i.title.charAt(at + w.length));
  });
  return (young ? 1 : 0) + (writing ? 1 : 0) + (partial ? 1 : 0);
}

/** Blogger serves any width: /s72-c/ (72 px cropped) → /s800/. */
export const bigIllustUrl = (url: string) => url.replace(/\/s\d+(-c)?\//, '/s800/');
