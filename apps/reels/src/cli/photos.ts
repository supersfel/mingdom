import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  credit,
  photoQueries,
  pickPhoto,
  searchUrl,
  thumbUrl,
  type Found,
  type Photos,
} from '../photos.ts';
import type { Script } from '../script.ts';

const UA = 'mingdom-reels/0.1 (+https://github.com/supersfel/mingdom)';
const MAX_BYTES = 8_000_000;
const TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null;
const str = (x: unknown) => (typeof x === 'string' ? x : null);
const int = (x: unknown) => (typeof x === 'number' ? x : null);

async function search(query: string): Promise<Found[]> {
  const res = await fetch(searchUrl(query), {
    headers: { 'user-agent': UA },
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`사진 검색 ${res.status}`);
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
  for (const [i, { key, query }] of photoQueries(script).entries()) {
    try {
      const list = cache.get(query) ?? (await search(query));
      cache.set(query, list);
      const pick = pickPhoto(list, used);
      if (!pick) continue;
      const { bytes, ext } = await download(pick.url);
      const file = `img/${String(i).padStart(2, '0')}.${ext}`;
      await writeFile(join(dir, file), bytes);
      used.add(pick.url);
      photos[key] = { file, credit: credit(pick) };
    } catch (e) {
      console.warn(`사진 건너뜀 (${key}: ${query}): ${(e as Error).message}`);
    }
  }
  return photos;
}
