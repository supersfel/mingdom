/**
 * Writes the photo credits of rendered episodes and teasers anew (#950), without rendering:
 *   pnpm --filter reels long:credits long/<episode>.json out/long-<slug> [<script> <dir> …]
 * Only the description changes. The corner of the frame keeps what was rendered.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { commonsUrl, pickAllCommons, unnamedNote, type CommonsPhoto } from '../commons.ts';
import { shotsOf, withCredits, WORLD, type LongScript } from '../long/long.ts';
import type { Teaser } from '../long/teaser.ts';
import { longMetadata } from '../long/upload.ts';
import { recredit } from './long-make.ts';
import { wiki } from './photos.ts';

/** Titles Commons takes in one request. */
const AT_ONCE = 50;
/** Commons shows titles with spaces, whatever the script wrote. */
const tidy = (title: string) => title.replace(/_/g, ' ');

const isTeaser = (s: LongScript | Teaser): s is Teaser => 'lines' in s;

function imagesOf(s: LongScript | Teaser): string[] {
  if (isTeaser(s)) return s.lines.map((l) => l.image);
  const maps = s.chapters.some((c) => c.lines.some((l) => l.chart?.kind === 'map'));
  return [
    ...shotsOf(s).flatMap((x) => (x.kind === 'photo' ? [x.image] : [])),
    ...(maps ? [WORLD.image] : []),
    ...(s.cover?.photo ? [s.cover.photo] : []),
  ];
}

async function look(titles: string[]): Promise<Map<string, CommonsPhoto>> {
  const found = new Map<string, CommonsPhoto>();
  // One request at a time: Wikimedia blocks parallel ones.
  for (let i = 0; i < titles.length; i += AT_ONCE) {
    const res = await wiki(commonsUrl(titles.slice(i, i + AT_ONCE).join('|')));
    if (!res.ok) throw new Error(`사진 정보를 못 받았어요 (${res.status})`);
    for (const [t, p] of pickAllCommons(await res.json())) found.set(t, p);
  }
  return found;
}

const args = process.argv.slice(2);
if (!args.length || args.length % 2)
  throw new Error('사용법: long:credits <script.json> <outDir> [<script.json> <outDir> …]');
const jobs = await Promise.all(
  Array.from({ length: args.length / 2 }, async (_, i) => {
    const [file, dir] = [args[i * 2]!, args[i * 2 + 1]!];
    const script = JSON.parse(await readFile(file, 'utf8')) as LongScript | Teaser;
    return { file, dir, script, images: [...new Set(imagesOf(script))] };
  }),
);
const photos = await look([...new Set(jobs.flatMap((j) => j.images.map(tidy)))]);
for (const [title, p] of photos) if (p.unnamed) console.log(`${title}${unnamedNote(p)}`);

for (const { file, dir, script, images } of jobs) {
  const gone = images.filter((t) => !photos.has(tidy(t)));
  if (gone.length) {
    // Deleted, or its licence changed: a person's or Claude's decision, not a new credit.
    console.log(`${file}: 그대로 둠. 공용에서 못 찾은 사진: ${gone.join(', ')}`);
    process.exitCode = 1;
    continue;
  }
  const credits = [...new Set(images.map((t) => photos.get(tidy(t))!.credit))];
  const out = join(dir, isTeaser(script) ? 'credits.json' : 'description.txt');
  const old = await readFile(out, 'utf8');
  const text = isTeaser(script) ? JSON.stringify(credits) : withCredits(old, credits);
  if (!isTeaser(script)) longMetadata(script, text);
  await writeFile(out, text);
  for (const t of images) await recredit(t, photos.get(tidy(t))!.credit);
  console.log(`${file}: ${text === old ? '그대로' : '출처를 새로 씀'} (${credits.length}건)`);
}
