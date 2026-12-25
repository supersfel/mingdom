// 지식 롱폼 (#767), never uploaded from here:
//   pnpm -s long long/ginkgo.json [out/long]          → long.mp4, thumb.jpg, description.txt
//   pnpm -s long long/ginkgo.json [out/long] --sheet  → sheet.jpg, every picture on one page (no voice)
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import {
  checkLong,
  LONG,
  longDescription,
  longSegments,
  placeLong,
  type LongScript,
} from '../long.ts';
import type { Track } from '../track.ts';
import { saveCommons } from './photos.ts';
import { page, render } from './render.ts';
import { speakSegments } from './speak.ts';

const args = process.argv.slice(2);
const [file, outDir] = args.filter((a) => !a.startsWith('--'));
const script = JSON.parse(await readFile(file ?? '', 'utf8')) as LongScript;
const errors = checkLong(script);
if (errors.length) throw new Error(`대본 오류:\n${errors.join('\n')}`);

const dir = resolve(outDir ?? 'out/long');
await mkdir(dir, { recursive: true });
const wanted = script.chapters.flatMap((c, ci) =>
  c.lines.map((l, li) => ({ key: `c${ci}l${li}`, title: l.photo })),
);
const photos = await saveCommons(wanted, dir, LONG.width);

if (args.includes('--sheet')) {
  const track: Track = { clips: [], duration: 1 };
  console.log(await page('LongSheet', join(dir, 'sheet.jpg'), { script, track, photos }, dir));
} else {
  const clips = await speakSegments(longSegments(script), dir, {
    voice: LONG.voice,
    rate: () => LONG.rate,
    tail: LONG.tail,
  });
  const placed = placeLong(clips);
  const track: Track = {
    clips: clips.map((c, i) => ({ key: c.key, file: c.file, words: c.words, ...placed[i]! })),
    duration: placed.at(-1)!.end + LONG.end,
  };
  if (track.duration < LONG.minSeconds || track.duration > LONG.maxSeconds)
    throw new Error(`실제 길이가 8~15분을 벗어나요: ${Math.round(track.duration)}초`);
  const props = { script, track, photos };
  await writeFile(join(dir, 'props.json'), JSON.stringify(props));
  await writeFile(
    join(dir, 'description.txt'),
    longDescription(
      script,
      track,
      Object.values(photos).map((p) => p.credit),
    ),
  );
  await page('LongThumb', join(dir, 'thumb.jpg'), props, dir);
  console.log(await render('Long', join(dir, 'long.mp4'), props, dir));
}
