/**
 * Grows the toon panel library with leftover free quota (#633): draws the panels `growPlan` asks for
 * until the quota runs out, and keeps each one in `reels-toon-lib`. Run late at night (after the
 * day's toon) by the Reels workflow, or by hand.
 *   pnpm --filter reels toon:grow [count=4]
 */
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { castFile, artPrompt } from '../toon.ts';
import { growReady } from '../recent.ts';
import { growPlan, libName } from '../toon-lib.ts';
import { recent, toonTries } from './recent.ts';
import { CAST_DIR, drawPanel, ghPanelStore, QUOTA_MESSAGE, type PanelStore } from './toon-art.ts';

export async function grow(n: number, store: PanelStore = ghPanelStore): Promise<string[]> {
  const plan = growPlan(await store.list(), n);
  const dir = await mkdtemp(join(tmpdir(), 'toon-grow-'));
  const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 12);
  const saved: string[] = [];
  for (const [i, art] of plan.entries()) {
    let img: Buffer;
    try {
      img = await drawPanel(
        artPrompt(art),
        art.cast.map((id) => join(CAST_DIR, castFile(id))),
      );
    } catch (e) {
      if ((e as Error).message === QUOTA_MESSAGE) break;
      throw e;
    }
    const file = join(dir, `grow-${i}.jpg`);
    await writeFile(file, img);
    const name = libName(art, stamp, i);
    await store.save(file, name);
    saved.push(name);
  }
  return saved;
}

if (process.argv[1]?.endsWith('toon-grow.ts')) {
  // Leave the quota to the coming toon unless one already drew today (#663). --force skips this.
  const [{ last7days }, tries] = await Promise.all([recent(), toonTries()]);
  if (!process.argv.includes('--force') && !growReady(last7days, tries, new Date())) {
    console.log('오늘 만화 썰이 아직 안 그려져서 한도를 남겨 둬요 (#663)');
    process.exit(0);
  }
  const saved = await grow(Number(process.argv.slice(2).find((a) => !a.startsWith('--')) ?? 4));
  console.log(
    saved.length
      ? `라이브러리에 컷 ${saved.length}장 추가: ${saved.join(', ')}`
      : '그림 한도가 없어 오늘은 추가하지 않았어요',
  );
}
