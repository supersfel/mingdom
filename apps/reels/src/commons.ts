/**
 * Old photos of the person a 실화 인물 reel is about (#749), from Wikimedia Commons by exact file
 * name: a search could put the wrong person's face on a true story.
 */
export interface CommonsPhoto {
  url: string;
  credit: string;
  ratio: number;
}

/** Fits the frame's width without a huge download. */
const WIDTH = 1280;
/** Smaller scans turn to mush full-width. */
const MIN_SIDE = 330;
/** Reusable in an edited video with a credit. Share-alike would bind the whole video: left out. */
const FREE = /^(public domain|pd\b.*|cc0.*|cc by \d(\.\d)?.*)$/i;
/** A made-up picture in a true story. Commons only knows when the uploader says so. */
const AI_MADE = /\bAI[- ]generated\b|\bgenerated (by|with|using)\b/i;
/**
 * Left out by hand: a ginkgo with male flowers and seeds on one branch, dated November (#767).
 * No such tree fits what the video says, so none of this uploader's photos are used.
 */
const DISTRUSTED = /SaatPilot/i;

export function commonsUrl(title: string, width: number = WIDTH): string {
  const u = new URL('https://commons.wikimedia.org/w/api.php');
  u.search = new URLSearchParams({
    action: 'query',
    format: 'json',
    titles: title,
    prop: 'imageinfo',
    iiprop: 'url|size|extmetadata',
    iiurlwidth: String(width),
  }).toString();
  return u.href;
}

interface Info {
  thumburl?: string;
  url?: string;
  width?: number;
  height?: number;
  extmetadata?: Record<string, { value?: unknown } | undefined>;
}

const plain = (html: string) =>
  html
    .replace(/<[^>]*>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&[a-z#0-9]+;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** The picture and its credit, or null when it is missing, too small or not free to use. */
export function pickCommons(json: unknown): CommonsPhoto | null {
  return pick(pagesOf(json)[0]);
}

/** The usable pictures of a reply about many titles (`commonsUrl('File:A.jpg|File:B.jpg')`), by title. */
export function pickAllCommons(json: unknown): Map<string, CommonsPhoto> {
  const out = new Map<string, CommonsPhoto>();
  for (const page of pagesOf(json)) {
    const photo = pick(page);
    if (photo && page.title) out.set(page.title, photo);
  }
  return out;
}

interface Page {
  title?: string;
  imageinfo?: Info[];
}

const pagesOf = (json: unknown): Page[] =>
  Object.values((json as { query?: { pages?: Record<string, Page> } } | null)?.query?.pages ?? {});

function pick(page: Page | undefined): CommonsPhoto | null {
  const info = page?.imageinfo?.[0];
  const url = info?.thumburl ?? info?.url;
  if (!info || !url || !/^https:\/\/(upload|thumb)\.wikimedia\.org\//.test(url)) return null;
  if (Math.min(info.width ?? 0, info.height ?? 0) < MIN_SIDE) return null;
  const text = (key: string) => {
    const v = info.extmetadata?.[key]?.value;
    return typeof v === 'string' ? plain(v) : '';
  };
  const license = text('LicenseShortName');
  if (!FREE.test(license) || /\b(sa|nc|nd)\b/i.test(license)) return null;
  if (AI_MADE.test(text('Categories')) || DISTRUSTED.test(text('Artist'))) return null;
  const name = /^public domain|^pd/i.test(license) ? '퍼블릭 도메인' : license;
  // Some uploads carry the word "null" for the author; Ifremer's archive is named in the title (#821).
  const artist = text('Artist').replace(/^null$/i, '');
  const by = (artist || (/\(Ifremer /.test(page?.title ?? '') ? 'Ifremer' : '')).slice(0, 40);
  const known = by && !/unknown|미상/i.test(by);
  return {
    url,
    credit: `사진: ${known ? by : 'Wikimedia Commons'} · ${name}`,
    ratio: info.width! / info.height!,
  };
}
