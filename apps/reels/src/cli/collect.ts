/**
 * Reads each source's list page (if its robots.txt allows) and writes today's hot topics.
 *   node --experimental-strip-types src/cli/collect.ts [--avoid 단어,단어]
 * Output: out/topics/<YYYY-MM-DD-HHmm>.json — titles, links and like counts only.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Post } from '../collect/parse.ts';
import { allowed } from '../collect/robots.ts';
import { DEFAULT_AVOID, SOURCES, stale, type Source } from '../collect/sources.ts';
import { debates, rankTopics, talkedAbout, type Topic } from '../collect/topics.ts';

const UA = 'Mozilla/5.0 (compatible; mingdom-reels/0.1; +https://github.com/supersfel/mingdom)';
/** List pages are small; anything bigger is not what we expect. */
const MAX_BYTES = 2_000_000;

async function get(url: string): Promise<string> {
  const res = await fetch(url, {
    headers: {
      'user-agent': UA,
      accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    },
    signal: AbortSignal.timeout(15_000),
    redirect: 'follow',
  });
  if (!res.ok) throw new Error(`${res.status}`);
  const body = await res.text();
  if (body.length > MAX_BYTES) throw new Error('너무 큰 응답');
  return body;
}

export interface Collected {
  at: string;
  sources: { id: string; name: string; posts: number; error?: string }[];
  topics: Topic[];
  /** Each site's most liked posts, so the script writer can judge beyond word overlap. */
  hot: Post[];
  /** Posts that ask readers to pick a side, from any one site: the best reel material (#277). */
  debates: Post[];
  /** Posts with the most comments right now (per site): where people are actually arguing (#294). */
  talk: Post[];
}

const HOT_PER_SOURCE = 8;

async function read(s: Source): Promise<Post[]> {
  const u = new URL(s.url);
  const robots = await get(`${u.origin}/robots.txt`).catch(() => '');
  if (!allowed(robots, u.pathname + u.search)) throw new Error('robots.txt가 막음');
  return s.parse(await get(s.url));
}

export async function collect(avoid: string[] = DEFAULT_AVOID): Promise<Collected> {
  const posts: Post[] = [];
  const sources: Collected['sources'] = [];
  // One site at a time: a few requests a day, never a burst.
  for (const s of SOURCES) {
    try {
      // Old evergreen debates never reach the topic lists (#301).
      const list = (await read(s)).filter((p) => !stale(p.title));
      posts.push(...list);
      sources.push({ id: s.id, name: s.name, posts: list.length });
    } catch (e) {
      sources.push({ id: s.id, name: s.name, posts: 0, error: (e as Error).message });
    }
  }
  const hot = SOURCES.flatMap((s) =>
    posts
      .filter((p) => p.source === s.name && !avoid.some((a) => p.title.includes(a)))
      .sort((a, b) => b.score - a.score)
      .slice(0, HOT_PER_SOURCE),
  );
  return {
    at: new Date().toISOString(),
    sources,
    topics: rankTopics(posts, { avoid }),
    hot,
    debates: debates(posts, { avoid }),
    talk: talkedAbout(posts, { avoid, limit: 12 }),
  };
}

if (process.argv[1]?.endsWith('collect.ts')) {
  const i = process.argv.indexOf('--avoid');
  const extra = i > 0 ? (process.argv[i + 1] ?? '').split(',').filter(Boolean) : [];
  const result = await collect([...DEFAULT_AVOID, ...extra]);
  // Korean time in the file name (the PC may not be set to it).
  const stamp = new Date(Date.parse(result.at) + 9 * 3600_000)
    .toISOString()
    .slice(0, 16)
    .replace(/[T:]/g, '-');
  const dir = join('out', 'topics');
  await mkdir(dir, { recursive: true });
  const file = join(dir, `${stamp}.json`);
  await writeFile(file, JSON.stringify(result, null, 2));
  for (const s of result.sources) console.log(`${s.name}: ${s.error ?? `${s.posts}개`}`);
  for (const t of result.topics)
    console.log(`${t.heat}  ${t.keyword} (+${t.also.join(',')})  ${t.sources.join('·')}`);
  console.log(file);
}
