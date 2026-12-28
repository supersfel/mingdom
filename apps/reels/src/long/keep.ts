/**
 * Photos and voice clips of a long-form episode are kept on this machine (#821): an episode is
 * looked at, fixed and rendered several times, and each run used to fetch all of it again
 * (~10 minutes for 120 lines and 110 photos).
 */
import { createHash } from 'node:crypto';
import { access, mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

export interface Made<T> {
  data: Uint8Array;
  ext: string;
  meta: T;
}

/** The kept file and notes for `key`, made on the first ask. The notes go in last: no notes, no file. */
export async function keep<T>(
  dir: string,
  key: string,
  make: () => Promise<Made<T>>,
): Promise<{ file: string; ext: string; meta: T }> {
  const base = join(dir, createHash('sha256').update(key).digest('hex').slice(0, 32));
  try {
    const { ext, meta } = JSON.parse(await readFile(`${base}.json`, 'utf8')) as Made<T>;
    const file = `${base}.${ext}`;
    await access(file);
    return { file, ext, meta };
  } catch {
    // Not kept yet, or half-written: make it.
  }
  const { data, ext, meta } = await make();
  await mkdir(dir, { recursive: true });
  const file = `${base}.${ext}`;
  await writeFile(`${file}.tmp`, data);
  await rename(`${file}.tmp`, file);
  await writeFile(`${base}.json.tmp`, JSON.stringify({ ext, meta }));
  await rename(`${base}.json.tmp`, `${base}.json`);
  return { file, ext, meta };
}

/** Corrects the notes of a kept file; false when nothing is kept under `key`. */
export async function noteKept<T extends object>(
  dir: string,
  key: string,
  patch: Partial<T>,
): Promise<boolean> {
  const base = join(dir, createHash('sha256').update(key).digest('hex').slice(0, 32));
  const old = await readFile(`${base}.json`, 'utf8').catch(() => null);
  if (!old) return false;
  const { ext, meta } = JSON.parse(old) as Made<T>;
  await writeFile(`${base}.json.tmp`, JSON.stringify({ ext, meta: { ...meta, ...patch } }));
  await rename(`${base}.json.tmp`, `${base}.json`);
  return true;
}

/** Runs `work` over the items, at most `n` at once; results in the items' order. */
export async function eachLimit<A, B>(
  items: readonly A[],
  n: number,
  work: (item: A, i: number, worker: number) => Promise<B>,
): Promise<B[]> {
  const out: B[] = [];
  let next = 0;
  let failed = false;
  const run = async (worker: number) => {
    while (!failed && next < items.length) {
      const i = next++;
      try {
        out[i] = await work(items[i]!, i, worker);
      } catch (e) {
        failed = true;
        throw e;
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, (_, w) => run(w)));
  return out;
}

/** Something each worker opens once, only when it first needs it; `opened` lists them for closing. */
export function lazyEach<T>(open: (worker: number) => Promise<T>) {
  // A Map, not an array: when only worker 2 opens one, an array has holes (#844).
  const made = new Map<number, Promise<T>>();
  return {
    get(worker: number): Promise<T> {
      let p = made.get(worker);
      if (!p) made.set(worker, (p = open(worker)));
      return p;
    },
    async opened(): Promise<T[]> {
      const all = await Promise.allSettled(made.values());
      return all.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
    },
  };
}
