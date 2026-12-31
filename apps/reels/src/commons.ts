/**
 * Old photos of the person a 실화 인물 reel is about (#749), from Wikimedia Commons by exact file
 * name: a search could put the wrong person's face on a true story.
 */
import { creditName, plain } from './commons-credit.ts';

export interface CommonsPhoto {
  url: string;
  credit: string;
  ratio: number;
  /** CC BY, but Commons names no author: look at its page before using it (#950). */
  unnamed?: true;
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
/**
 * CC BY has the name shown as written, so a photo signed with a hate group's name is left out (#1080).
 * The Black Dragon Society (黒龍会) was a Japanese ultranationalist group (#1144).
 */
const HATEFUL =
  /waffen[\s_-]?ss(?![a-z])|(?<![a-z])(nazi|hitler|himmler|ku klux klan|black dragon society)|[黒黑]龍[会會]/i;
/** A real photo, but "사진: ChatGPT AI" on screen tells viewers the picture is made up (#1139). */
const AI_NAMED = /chatgpt|openai|midjourney|dall[·\-\s]?e(?![a-z])|stable diffusion/i;
/** Capitals only: Ai is also a name. */
const AI_WORD = /(?<![A-Za-z])AI(?![A-Za-z])/;

export function commonsUrl(title: string, width: number = WIDTH): string {
  const u = new URL('https://commons.wikimedia.org/w/api.php');
  u.search = new URLSearchParams({
    action: 'query',
    format: 'json',
    titles: title,
    prop: 'imageinfo',
    iiprop: 'url|size|user|extmetadata',
    iiurlwidth: String(width),
  }).toString();
  return u.href;
}

interface Info {
  thumburl?: string;
  url?: string;
  width?: number;
  height?: number;
  user?: string;
  extmetadata?: Record<string, { value?: unknown } | undefined>;
}

/** The picture and its credit, or null when it is missing, too small or not free to use. */
export function pickCommons(json: unknown): CommonsPhoto | null {
  return pick(pagesOf(json)[0]);
}

/** Goes next to a photo in the lists people and Claude pick from. */
export const unnamedNote = (p: CommonsPhoto) =>
  p.unnamed ? ' | ⚠ CC BY인데 촬영자 이름이 없어요: 공용 페이지를 보고 고르기' : '';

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
  const raw = (key: string) => {
    const v = info.extmetadata?.[key]?.value;
    return typeof v === 'string' ? v : '';
  };
  const text = (key: string) => plain(raw(key));
  const license = text('LicenseShortName');
  if (!FREE.test(license) || /\b(sa|nc|nd)\b/i.test(license)) return null;
  if (AI_MADE.test(text('Categories')) || DISTRUSTED.test(text('Artist'))) return null;
  const name = /^public domain|^pd/i.test(license) ? '퍼블릭 도메인' : license;
  // Ifremer's archive carries "null" for the author and is named in the title (#821).
  const by =
    creditName({
      artist: raw('Artist'),
      attribution: raw('Attribution'),
      source: raw('Credit'),
      user: info.user,
      free: name === '퍼블릭 도메인',
    }) || (/\(Ifremer /.test(page?.title ?? '') ? 'Ifremer' : '');
  if (HATEFUL.test(by) || AI_NAMED.test(by) || AI_WORD.test(by)) return null;
  return {
    url,
    credit: `사진: ${by || 'Wikimedia Commons'} · ${name}`,
    ratio: info.width! / info.height!,
    ...(!by && /^cc by/i.test(license) ? { unnamed: true as const } : {}),
  };
}
