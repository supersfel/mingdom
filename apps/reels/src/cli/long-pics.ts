/**
 * Finds Commons photos a long-form script may use (#767): free, not share-alike, big enough —
 * the same test `long:make` applies. Pin the exact "File:…" title you pick in the script.
 *   pnpm --filter reels long:pics "<영어 검색어>" [개수=30]
 *   pnpm --filter reels long:pics "Category:Mount Bromo" 50   (when the search server is too busy)
 */
import { commonsUrl, pickAllCommons, unnamedNote, type CommonsPhoto } from '../commons.ts';
import { wiki } from './photos.ts';

/** Most titles the API takes at once. */
const MAX_TITLES = 50;

interface SearchReply {
  error?: { info?: string };
  query?: { search?: { title: string }[]; categorymembers?: { title: string }[] };
}

/** File titles of a search. Commons answers 200 with an error inside when busy: wait and retry. */
export async function searchTitles(ask: () => Promise<unknown>, wait = 4000): Promise<string[]> {
  for (let attempt = 1; ; attempt++) {
    const r = (await ask()) as SearchReply;
    if (!r.error) return (r.query?.search ?? r.query?.categorymembers ?? []).map((x) => x.title);
    if (attempt === 4) throw new Error(`위키미디어 검색이 바빠요: ${r.error.info ?? ''}`);
    await new Promise((done) => setTimeout(done, wait * attempt));
  }
}

export async function findLongPics(q: string, n = 30): Promise<string[]> {
  const u = new URL('https://commons.wikimedia.org/w/api.php');
  u.search = new URLSearchParams({
    action: 'query',
    format: 'json',
    ...(q.startsWith('Category:')
      ? { list: 'categorymembers', cmtitle: q, cmtype: 'file', cmlimit: String(n) }
      : {
          list: 'search',
          srnamespace: '6',
          srsearch: `${q} filetype:bitmap`,
          srlimit: String(n),
        }),
  }).toString();
  const titles = await searchTitles(async () => (await wiki(u.href)).json());
  const found = new Map<string, CommonsPhoto>();
  // One request per `MAX_TITLES` photos, not one each: faster, and Commons blocks busy clients (#810).
  for (let i = 0; i < titles.length; i += MAX_TITLES) {
    const reply = await wiki(commonsUrl(titles.slice(i, i + MAX_TITLES).join('|')));
    if (!reply.ok) throw new Error(`사진 정보를 못 받았어요 (${reply.status})`);
    const json = (await reply.json()) as SearchReply;
    if (json.error) throw new Error(`사진 정보를 못 받았어요: ${json.error.info ?? ''}`);
    for (const [title, photo] of pickAllCommons(json)) found.set(title, photo);
  }
  return titles.flatMap((t) => {
    const p = found.get(t);
    return p ? [`${t}  | ${p.credit} | 가로/세로 ${p.ratio.toFixed(2)}${unnamedNote(p)}`] : [];
  });
}

if (process.argv[1]?.endsWith('long-pics.ts')) {
  const q = process.argv[2];
  if (!q) throw new Error('사용법: long:pics "<검색어>" [개수]');
  const found = await findLongPics(q, Number(process.argv[3] ?? 30));
  console.log(
    found.length ? found.join('\n') : '쓸 수 있는 사진이 없어요. 다른 검색어로 찾아 주세요',
  );
}
