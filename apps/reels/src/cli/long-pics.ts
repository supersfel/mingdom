/**
 * Finds Commons photos a long-form script may use (#767): free, not share-alike, big enough —
 * the same test `long:make` applies. Pin the exact "File:…" title you pick in the script.
 *   pnpm --filter reels long:pics "<영어 검색어>" [개수=30]
 */
import { commonsUrl, pickCommons } from '../commons.ts';
import { wiki } from './photos.ts';

interface SearchReply {
  error?: { info?: string };
  query?: { search?: { title: string }[] };
}

/** File titles of a search. Commons answers 200 with an error inside when busy: wait and retry. */
export async function searchTitles(ask: () => Promise<unknown>, wait = 4000): Promise<string[]> {
  for (let attempt = 1; ; attempt++) {
    const r = (await ask()) as SearchReply;
    if (!r.error) return r.query?.search?.map((x) => x.title) ?? [];
    if (attempt === 4) throw new Error(`위키미디어 검색이 바빠요: ${r.error.info ?? ''}`);
    await new Promise((done) => setTimeout(done, wait * attempt));
  }
}

export async function findLongPics(q: string, n = 30): Promise<string[]> {
  const u = new URL('https://commons.wikimedia.org/w/api.php');
  u.search = new URLSearchParams({
    action: 'query',
    format: 'json',
    list: 'search',
    srnamespace: '6',
    srsearch: `${q} filetype:bitmap`,
    srlimit: String(n),
  }).toString();
  const titles = await searchTitles(async () => (await wiki(u.href)).json());
  const out: string[] = [];
  for (const t of titles) {
    const p = pickCommons(await (await wiki(commonsUrl(t))).json());
    if (p) out.push(`${t}  | ${p.credit} | 가로/세로 ${p.ratio.toFixed(2)}`);
  }
  return out;
}

if (process.argv[1]?.endsWith('long-pics.ts')) {
  const q = process.argv[2];
  if (!q) throw new Error('사용법: long:pics "<검색어>" [개수]');
  const found = await findLongPics(q, Number(process.argv[3] ?? 30));
  console.log(
    found.length ? found.join('\n') : '쓸 수 있는 사진이 없어요. 다른 검색어로 찾아 주세요',
  );
}
