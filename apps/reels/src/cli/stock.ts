// The next researched story to make, or null when the shelf is empty (#749):
//   pnpm -s stock  →  { "next": "stock/0002-….json", "left": 3 }
import { readdir, readFile } from 'node:fs/promises';
import { nextStock } from '../stock.ts';
import { listReleases } from './ops-store.ts';

const dir = new URL('../../stock/', import.meta.url);
const files = (await readdir(dir)).filter((f) => f.endsWith('.json'));
const [items, releases] = await Promise.all([
  Promise.all(
    files.map(async (file) => {
      const { title } = JSON.parse(await readFile(new URL(file, dir), 'utf8')) as { title: string };
      return { file, title };
    }),
  ),
  listReleases<{ tag_name: string; name: string | null }>(),
]);
const { next, left } = nextStock(
  items,
  releases.filter((r) => r.tag_name.startsWith('reels/')).map((r) => r.name ?? ''),
);
console.log(JSON.stringify({ next: next && `stock/${next}`, left }));
