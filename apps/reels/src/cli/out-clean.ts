/**
 * Clears old renders out of `out/` (#993): the autopilot's folder grew to 39 GB of old versions and scratch files.
 * Kept: anything from the last day, and the newest render of each episode that a script or teaser still names.
 */
import { readdir, readFile, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';

export type Entry = { name: string; mtime: number };

const DAY = 24 * 3600_000;

/** `long-sky-4`, `long-ginkgo-v2` → `long-sky`, `long-ginkgo`. */
export function family(name: string): string {
  return name.replace(/-v?\d+$/, '');
}

export function toDelete(entries: Entry[], referenced: Set<string>, now: number): string[] {
  const newest = new Map<string, Entry>();
  for (const e of entries) {
    if (!referenced.has(e.name)) continue;
    const f = family(e.name);
    const cur = newest.get(f);
    if (!cur || e.mtime > cur.mtime) newest.set(f, e);
  }
  return entries
    .filter((e) => now - e.mtime >= DAY)
    .filter((e) => newest.get(family(e.name)) !== e)
    .map((e) => e.name);
}

/** Folder names under `out/` that the long-form notes and teaser scripts point at. */
async function referencedIn(root: string): Promise<Set<string>> {
  const found = new Set<string>();
  for (const dir of ['long', 'long/teasers']) {
    const files = await readdir(join(root, dir)).catch(() => [] as string[]);
    for (const f of files) {
      if (!/\.(md|json)$/.test(f)) continue;
      const text = await readFile(join(root, dir, f), 'utf8');
      for (const m of text.matchAll(/out\/([A-Za-z0-9_-]+)/g)) found.add(m[1]!);
    }
  }
  return found;
}

async function main(): Promise<void> {
  const root = process.cwd();
  const out = join(root, 'out');
  const names = await readdir(out).catch(() => [] as string[]);
  const entries: Entry[] = [];
  for (const name of names) entries.push({ name, mtime: (await stat(join(out, name))).mtimeMs });
  const gone = toDelete(entries, await referencedIn(root), Date.now());
  for (const name of gone) await rm(join(out, name), { recursive: true, force: true });
  console.log(`out 청소: ${gone.length}개 지움, ${entries.length - gone.length}개 남김`);
}

if (process.argv[1]?.endsWith('out-clean.ts')) await main();
