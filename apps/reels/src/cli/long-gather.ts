/**
 * Gathers photo candidates for a long-form episode from Commons categories and shows them on one
 * sheet (#824): a hundred photos are picked by eye, and the search server is often too busy.
 *   pnpm --filter reels long:gather find "Dry ice" "Superconduct"        real category names, by prefix
 *   pnpm --filter reels long:gather add out/cold "Dry ice" "Frost"       free photos, numbered in out/cold/pics.json
 *   pnpm --filter reels long:gather sheet out/cold 0-39 52               small pictures → out/cold/sheet-0.jpg
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { commonsUrl, pickAllCommons } from '../commons.ts';
import { eachLimit } from '../long/keep.ts';
import { wiki } from './photos.ts';

const API = 'https://commons.wikimedia.org/w/api.php';
/** Photos looked at per category. */
const PER_CATEGORY = 100;
/** Most titles the API takes at once. */
const MAX_TITLES = 50;
/** A smaller thumbnail; Commons only serves a few fixed widths quickly. */
const THUMB = 330;

export interface Gathered {
  title: string;
  category: string;
  /** What the uploader says it shows. */
  about: string;
  width: number;
  ratio: number;
}
interface Kept {
  done: string[];
  pics: Gathered[];
}
interface Page {
  title: string;
  imageinfo?: {
    width?: number;
    thumburl?: string;
    extmetadata?: { ImageDescription?: { value?: unknown } };
  }[];
}
interface Reply {
  error?: { info?: string };
  query?: { allcategories?: { '*': string; files: number }[]; pages?: Record<string, Page> };
}

/** Commons answers 200 with an error inside when busy: that is not "no photos". */
async function ask(url: string): Promise<Reply> {
  const res = await wiki(url);
  if (!res.ok) throw new Error(`위키미디어가 답을 못 줬어요 (${res.status})`);
  const json = (await res.json()) as Reply;
  if (json.error) throw new Error(`위키미디어가 답을 못 줬어요: ${json.error.info ?? ''}`);
  return json;
}

export async function findCategories(prefix: string): Promise<{ name: string; files: number }[]> {
  const u = new URL(API);
  u.search = new URLSearchParams({
    action: 'query',
    format: 'json',
    list: 'allcategories',
    acprop: 'size',
    aclimit: '80',
    acmin: '1',
    acprefix: prefix,
  }).toString();
  return ((await ask(u.href)).query?.allcategories ?? [])
    .filter((c) => c.files > 0)
    .map((c) => ({ name: c['*'], files: c.files }));
}

const about = (p: Page) => {
  const v = p.imageinfo?.[0]?.extmetadata?.ImageDescription?.value;
  return typeof v === 'string'
    ? v
        .replace(/<[^>]*>/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 120)
    : '';
};

async function keptIn(dir: string): Promise<Kept> {
  try {
    return JSON.parse(await readFile(join(dir, 'pics.json'), 'utf8')) as Kept;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return { done: [], pics: [] };
    throw e;
  }
}

export interface Said {
  category: string;
  seen: number;
  added: (Gathered & { n: number })[];
  error?: string;
}

/** One category after another (Commons blocks busy clients), saved after each so nothing is lost. */
export async function gather(categories: string[], dir: string): Promise<Said[]> {
  await mkdir(dir, { recursive: true });
  const kept = await keptIn(dir);
  const have = new Set(kept.pics.map((p) => p.title));
  const said: Said[] = [];
  for (const name of categories) {
    // long:pics needs "Category:" in front; here it silently found nothing (#1070).
    const category = name.replace(/^Category:/i, '').trim();
    if (kept.done.includes(category)) continue;
    const u = new URL(commonsUrl(''));
    u.searchParams.delete('titles');
    u.searchParams.set('generator', 'categorymembers');
    u.searchParams.set('gcmtitle', `Category:${category}`);
    u.searchParams.set('gcmtype', 'file');
    u.searchParams.set('gcmlimit', String(PER_CATEGORY));
    try {
      const json = await ask(u.href);
      const free = pickAllCommons(json);
      const pages = Object.values(json.query?.pages ?? {});
      const added = pages.flatMap((p) => {
        const photo = free.get(p.title);
        if (!photo || have.has(p.title)) return [];
        have.add(p.title);
        const pic = {
          title: p.title,
          category,
          about: about(p),
          width: p.imageinfo?.[0]?.width ?? 0,
          ratio: Math.round(photo.ratio * 100) / 100,
        };
        return [{ ...pic, n: kept.pics.push(pic) - 1 }];
      });
      kept.done.push(category);
      said.push({ category, seen: pages.length, added });
      await writeFile(join(dir, 'pics.json'), JSON.stringify(kept));
    } catch (e) {
      said.push({ category, seen: 0, added: [], error: (e as Error).message });
    }
  }
  return said;
}

/** "3 7-9" as numbers below `count`, each once. */
export function numbersOf(args: string[], count: number): number[] {
  const out = args.flatMap((a) => {
    const m = a.match(/^(\d+)(?:-(\d+))?$/);
    if (!m) throw new Error(`번호는 3이나 7-9처럼 적어요: ${a}`);
    const [from, to] = [Number(m[1]), Math.min(Number(m[2] ?? m[1]), count - 1)];
    return Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i);
  });
  return [...new Set(out)];
}

/** Small pictures fetched at once: the file server allows a few, the API only one at a time. */
const DOWNLOADS = 4;
const CELL = { w: 320, h: 180, label: 20, cols: 6 } as const;

/** Small pictures side by side, each with its number under it. */
export async function sheet(
  dir: string,
  numbers: number[],
): Promise<{ file: string; missing: number[] }> {
  const { default: sharp } = await import('sharp');
  const { pics } = await keptIn(dir);
  const thumbs = new Map<string, string>();
  for (let i = 0; i < numbers.length; i += MAX_TITLES) {
    const titles = numbers.slice(i, i + MAX_TITLES).map((n) => pics[n]!.title);
    const json = await ask(commonsUrl(titles.join('|'), THUMB));
    for (const p of Object.values(json.query?.pages ?? {})) {
      const url = p.imageinfo?.[0]?.thumburl;
      if (url) thumbs.set(p.title, url);
    }
  }
  const got = await eachLimit(numbers, DOWNLOADS, async (n) => {
    const url = thumbs.get(pics[n]!.title);
    // One slow picture (20 s) must not throw away the other eleven.
    const res = url ? await wiki(url).catch(() => null) : null;
    if (!res?.ok) return { n };
    const small = await sharp(Buffer.from(await res.arrayBuffer()))
      .resize(CELL.w, CELL.h, { fit: 'contain', background: '#222' })
      .toBuffer();
    return { n, small };
  });
  const missing = got.filter((g) => !g.small).map((g) => g.n);
  const cells = got.flatMap(({ n, small }) => (small ? [{ n, small }] : []));
  if (!cells.length) throw new Error('받은 사진이 없어요. 잠시 뒤에 다시 해 주세요');
  const file = join(dir, `sheet-${numbers[0]}.jpg`);
  await sharp({
    create: {
      width: CELL.cols * CELL.w,
      height: Math.ceil(cells.length / CELL.cols) * (CELL.h + CELL.label),
      channels: 3,
      background: '#000',
    },
  })
    .composite(
      cells.flatMap(({ n, small }, i) => {
        const left = (i % CELL.cols) * CELL.w;
        const top = Math.floor(i / CELL.cols) * (CELL.h + CELL.label);
        const label = `<svg width="${CELL.w}" height="${CELL.label}"><rect width="100%" height="100%"/><text x="6" y="15" font-size="15" fill="#ff0">${n}</text></svg>`;
        return [
          { input: small, left, top },
          { input: Buffer.from(label), left, top: top + CELL.h },
        ];
      }),
    )
    .jpeg({ quality: 80 })
    .toFile(file);
  return { file, missing };
}

if (process.argv[1]?.endsWith('long-gather.ts')) {
  const [what, ...args] = process.argv.slice(2);
  if (what === 'find' && args.length) {
    for (const prefix of args) {
      const found = await findCategories(prefix).catch((e: Error) => e);
      console.log(
        `## ${prefix}: ${found instanceof Error ? found.message : found.map((c) => `${c.name}(${c.files})`).join(' | ') || '없어요'}`,
      );
    }
  } else if (what === 'add' && args.length > 1) {
    for (const s of await gather(args.slice(1), args[0]!)) {
      console.log(`## ${s.category}: ${s.error ?? `${s.seen}장 중 새로 ${s.added.length}장`}`);
      for (const p of s.added)
        console.log(`${p.n} | ${p.title} | ${p.width} | ${p.ratio} | ${p.about}`);
    }
  } else if (what === 'sheet' && args.length > 1) {
    const { pics } = await keptIn(args[0]!);
    const { file, missing } = await sheet(args[0]!, numbersOf(args.slice(1), pics.length));
    console.log(file, missing.length ? `못 받은 번호: ${missing.join(', ')}` : '');
  } else throw new Error('사용법: long:gather find|add|sheet … (파일 맨 위 설명)');
}
