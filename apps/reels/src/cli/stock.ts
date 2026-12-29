// The next researched script to make, or null when the shelf is empty (#749, sims #1023):
//   pnpm -s stock       →  { "next": "stock/0002-….json", "left": 3 }
//   pnpm -s stock sim   →  { "next": "sims/0002-….json", "left": 6 }
import { readdir, readFile } from 'node:fs/promises';
import { nextStock, type StockItem } from '../stock.ts';
import { listReleases } from './ops-store.ts';

export type Shelf = 'stock' | 'sims';

export async function shelf(name: Shelf): Promise<{ next: string | null; left: number }> {
  const dir = new URL(`../../${name}/`, import.meta.url);
  // Scripts are numbered; sims/ also holds the map (korea.json).
  const files = (await readdir(dir)).filter((f) => /^\d+-.*\.json$/.test(f));
  const [items, releases] = await Promise.all([
    Promise.all(
      files.map(async (file) => {
        const s = JSON.parse(await readFile(new URL(file, dir), 'utf8')) as Omit<StockItem, 'file'>;
        return { ...s, file };
      }),
    ),
    listReleases<{ tag_name: string; name: string | null }>(),
  ]);
  const { next, left } = nextStock(
    items,
    releases.filter((r) => r.tag_name.startsWith('reels/')).map((r) => r.name ?? ''),
  );
  return { next: next && `${name}/${next}`, left };
}

if (process.argv[1]?.endsWith('stock.ts'))
  console.log(JSON.stringify(await shelf(process.argv[2] === 'sim' ? 'sims' : 'stock')));
