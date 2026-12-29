/**
 * Opens every source of the long-form episodes that are not up yet and lists those a viewer
 * cannot open (#907):
 *   pnpm --filter reels long:links [long/<file>.json …]
 */
import { readdir, readFile } from 'node:fs/promises';
import { isGone, linkProblem, type Opened } from '../long/links.ts';
import type { LongScript } from '../long/long.ts';

const AT_ONCE = 8;
const TIMEOUT_MS = 20_000;

async function open(url: string): Promise<Opened> {
  try {
    const res = await fetch(url, {
      headers: {
        'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140 Safari/537.36',
      },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    // Only the status matters: do not download the page.
    await res.body?.cancel();
    return { status: res.status, finalUrl: res.url };
  } catch {
    return { status: null, finalUrl: url };
  }
}

/** Episodes without an upload link on the first line of their notes. */
async function waiting(): Promise<string[]> {
  const files = (await readdir('long')).filter((f) => f.endsWith('.json')).map((f) => `long/${f}`);
  const notes = await Promise.all(
    files.map((f) => readFile(f.replace(/\.json$/, '.md'), 'utf8').catch(() => '')),
  );
  return files.filter((_, i) => !notes[i]!.startsWith('업로드: '));
}

const files = process.argv.length > 2 ? process.argv.slice(2) : await waiting();
const usedBy = new Map<string, string[]>();
for (const f of files) {
  const s = JSON.parse(await readFile(f, 'utf8')) as LongScript;
  for (const { url } of s.sources) usedBy.set(url, [...(usedBy.get(url) ?? []), f]);
}

const queue = [...usedBy.keys()];
const problems: string[] = [];
await Promise.all(
  Array.from({ length: AT_ONCE }, async () => {
    for (let url = queue.pop(); url; url = queue.pop()) {
      const got = await open(url);
      const home = isGone(got.status) ? (await open(new URL('/', url).href)).status : null;
      const p = linkProblem(url, got, home);
      if (p) problems.push(`${p}\n  ${url}\n  ${usedBy.get(url)!.join(', ')}`);
    }
  }),
);
console.log(`${files.length}편, 링크 ${usedBy.size}개를 열어 봤어요. 볼 것 ${problems.length}개`);
for (const p of problems.sort()) console.log(p);
