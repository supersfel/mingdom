import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  credit,
  fillHook,
  photoQueries,
  pickPhoto,
  searchUrl,
  simplerQueries,
  thumbUrl,
  type Found,
  type Photos,
  previewLine,
  previewSummary,
} from '../photos.ts';
import { commonsUrl, pickCommons, unnamedNote } from '../commons.ts';
import type { Script } from '../script.ts';
import { lifeShots } from '../shots.ts';
import {
  bigIllustUrl,
  ILLUST_CREDIT,
  illustSearchUrl,
  isJapanese,
  parseIllustFeed,
  pickIllust,
  type Illust,
} from '../illust.ts';

const UA = 'mingdom-reels/0.1 (+https://github.com/supersfel/mingdom)';
const MAX_BYTES = 8_000_000;
export const TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null;
const str = (x: unknown) => (typeof x === 'string' ? x : null);
const int = (x: unknown) => (typeof x === 'number' ? x : null);

/** Openverse can take 15 s+ and answer 504 when busy (#309): wait longer and try twice. */
async function fetchSearch(query: string): Promise<Response> {
  let last: Error = new Error('사진 검색 실패');
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(searchUrl(query), {
        headers: { 'user-agent': UA },
        signal: AbortSignal.timeout(30_000),
      });
      if (res.ok) return res;
      last = new Error(`사진 검색 ${res.status}`);
      if (res.status < 500) break;
    } catch (e) {
      last = e as Error;
    }
  }
  throw last;
}

/** いらすとや's own search feed (#316). One request at a time, a short pause between them. */
async function searchIllust(query: string): Promise<Illust[]> {
  await new Promise((r) => setTimeout(r, 400));
  const res = await fetch(illustSearchUrl(query), {
    headers: { 'user-agent': UA },
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`いらすとや 검색 ${res.status}`);
  return parseIllustFeed(await res.json());
}

async function search(query: string): Promise<Found[]> {
  const res = await fetchSearch(query);
  const body: unknown = await res.json();
  const list = isObj(body) && Array.isArray(body.results) ? body.results : [];
  return list.filter(isObj).flatMap((r) => {
    const url = str(r.url);
    if (!url?.startsWith('https://')) return [];
    return [
      {
        url,
        license: str(r.license) ?? '',
        creator: str(r.creator),
        width: int(r.width),
        height: int(r.height),
        mature: r.mature === true,
      },
    ];
  });
}

async function download(url: string): Promise<{ bytes: Buffer; ext: string }> {
  for (const u of [thumbUrl(url), url]) {
    const res = await fetch(u, {
      headers: { 'user-agent': UA },
      signal: AbortSignal.timeout(20_000),
    });
    const ext = TYPES[(res.headers.get('content-type') ?? '').split(';')[0]!.trim()];
    if (!res.ok || !ext) continue;
    const bytes = Buffer.from(await res.arrayBuffer());
    if (bytes.length > MAX_BYTES) continue;
    return { bytes, ext };
  }
  throw new Error('사진을 받지 못했어요');
}

/**
 * Finds and saves a photo for every beat that asks for one, into `<dir>/img/`.
 * A beat whose search fails simply keeps the previous photo (the reel still renders).
 */
export async function findPhotos(script: Script, dir: string): Promise<Photos> {
  await mkdir(join(dir, 'img'), { recursive: true });
  const photos: Photos = {};
  const used = new Set<string>();
  const cache = new Map<string, Found[]>();
  const queries = photoQueries(script);
  for (const [i, { key, query }] of queries.entries()) {
    if (isJapanese(query)) {
      try {
        const pick = pickIllust(await searchIllust(query), used, query);
        if (!pick) {
          console.warn(`맞는 그림 없음 (${key}: ${query})`);
          continue;
        }
        const { bytes, ext } = await download(bigIllustUrl(pick.url));
        const file = `img/${String(i).padStart(2, '0')}.${ext}`;
        await writeFile(join(dir, file), bytes);
        used.add(pick.url);
        photos[key] = { file, credit: ILLUST_CREDIT, kind: 'illust' };
      } catch (e) {
        console.warn(`그림 건너뜀 (${key}: ${query}): ${(e as Error).message}`);
      }
      continue;
    }
    try {
      let pick: Found | undefined;
      let error: Error | undefined;
      // Up to 3 terms per beat, so a slow day costs minutes, not the whole run.
      for (const q of simplerQueries(query).slice(0, 3)) {
        try {
          const list = cache.get(q) ?? (await search(q));
          cache.set(q, list);
          pick = pickPhoto(list, used);
          if (pick) break;
        } catch (e) {
          error = e as Error;
        }
      }
      if (!pick) {
        console.warn(`사진 없음 (${key}: ${query})${error ? `: ${error.message}` : ''}`);
        continue;
      }
      const { bytes, ext } = await download(pick.url);
      const file = `img/${String(i).padStart(2, '0')}.${ext}`;
      await writeFile(join(dir, file), bytes);
      used.add(pick.url);
      photos[key] = { file, credit: credit(pick) };
    } catch (e) {
      console.warn(`사진 건너뜀 (${key}: ${query}): ${(e as Error).message}`);
    }
  }
  return fillHook(
    photos,
    queries.map((q) => q.key),
  );
}

const lifePhotos = (script: Script) => [
  { key: 'hook', title: script.hook.photo },
  // One key per new picture, cuts included (#940); a shot without one keeps the picture before it.
  ...lifeShots(script)
    .filter((s, i, all) => s.key.startsWith('line') && s.photo !== all[i - 1]?.photo)
    .map((s) => ({ key: s.key, title: s.photo })),
];

/** Wikimedia answers 429 to quick bursts: one request at a time, waiting when asked to. */
export async function wiki(url: string): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, {
      headers: { 'user-agent': UA },
      signal: AbortSignal.timeout(20_000),
    });
    if (res.ok || attempt >= 3 || (res.status !== 429 && res.status < 500)) return res;
    await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
  }
}

export async function commonsPhoto(title: string, width?: number) {
  const res = await wiki(commonsUrl(title, width));
  if (!res.ok) throw new Error(`사진 정보를 못 받았어요 (${res.status}): ${title}`);
  const pick = pickCommons(await res.json());
  if (!pick) throw new Error(`쓸 수 없는 사진이에요 (없음·너무 작음·라이선스): ${title}`);
  return pick;
}

/**
 * The exact photos of a life reel (#749). Unlike a search, a missing one stops the run: a true
 * story must not go out over the wrong picture or a blank frame.
 */
export async function findCommons(script: Script, dir: string): Promise<Photos> {
  await mkdir(join(dir, 'img'), { recursive: true });
  const photos: Photos = {};
  const saved = new Map<string, Photos[string]>();
  for (const { key, title } of lifePhotos(script)) {
    if (!title) continue;
    let photo = saved.get(title);
    if (!photo) {
      const pick = await commonsPhoto(title);
      const res = await wiki(pick.url);
      const ext = TYPES[(res.headers.get('content-type') ?? '').split(';')[0]!.trim()];
      if (!res.ok || !ext) throw new Error(`사진을 받지 못했어요 (${res.status}): ${title}`);
      const file = `img/${String(saved.size).padStart(2, '0')}.${ext}`;
      await writeFile(join(dir, file), Buffer.from(await res.arrayBuffer()));
      photo = { file, credit: pick.credit, ratio: pick.ratio };
      saved.set(title, photo);
    }
    photos[key] = photo;
  }
  return photos;
}

/**
 * Dry run before the workflow (#538): which drawing each beat would get, without downloading.
 * The workflow uploads to YouTube in the same run, so a wrong picture must be caught here.
 */
export async function previewPics(script: Script): Promise<string[]> {
  const used = new Set<string>();
  const out: string[] = [];
  if (script.format === 'life') {
    for (const { key, title } of lifePhotos(script)) {
      if (!title) continue;
      const found = await commonsPhoto(title).catch((e: Error) => e);
      out.push(
        found instanceof Error
          ? `${key}: ${title} → 검색 실패: ${found.message}`
          : `${key}: ${title} → ${found.credit} ${found.url}${unnamedNote(found)}`,
      );
    }
    return out;
  }
  for (const { key, query } of photoQueries(script)) {
    if (!isJapanese(query)) {
      out.push(`${key}: ${query} → (사진 검색, 미리보기 없음)`);
      continue;
    }
    try {
      const pick = pickIllust(await searchIllust(query), used, query);
      if (pick) used.add(pick.url);
      out.push(previewLine(key, query, pick));
    } catch (e) {
      out.push(`${key}: ${query} → 검색 실패: ${(e as Error).message}`);
    }
  }
  return out;
}

// CLI: pics <script.json> [--out <file.md>]  (--out: markdown for the workflow, #708)
if (process.argv[1]?.endsWith('photos.ts')) {
  const { readFile } = await import('node:fs/promises');
  const script = JSON.parse(await readFile(process.argv[2] ?? '', 'utf8')) as Script;
  const lines = await previewPics(script);
  console.log(lines.join('\n'));
  const at = process.argv.indexOf('--out');
  const out = at > 0 ? process.argv[at + 1] : undefined;
  if (out) await writeFile(out, previewSummary(lines));
}
