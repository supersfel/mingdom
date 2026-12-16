import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { checkScript, lengthError, SAMPLES, type Script } from '../script.ts';
import { SFX, SFX_FILES, toneWav } from '../sfx.ts';
import { findPhotos } from './photos.ts';
import { drawToon } from './toon-art.ts';
import { publish } from './publish.ts';
import { render } from './render.ts';
import { speak } from './speak.ts';
import { thumbAt } from '../track.ts';

const COMPOSITION = { card: 'Card', story: 'Story', top3: 'Top3', toon: 'Toon' } as const;

/** Script → photos + voice → mp4. Returns the video path. */
export async function make(
  script: Script,
  dir: string,
  opts: { voice?: 'female' | 'male'; publish?: boolean } = {},
) {
  const errors = checkScript(script);
  if (errors.length) throw new Error(`대본 오류: ${errors.join(' / ')}`);
  await mkdir(dir, { recursive: true });
  // Toon reels draw their own panels (#545); the others look for photos and drawings.
  const photos =
    script.format === 'toon' ? await drawToon(script, dir) : await findPhotos(script, dir);
  const track = await speak(script, dir, opts);
  // The estimate is rough; the real voice decides. Too long → no render, shorten the script.
  const tooLong = lengthError(track.duration);
  if (tooLong) throw new Error(`대본 오류: ${tooLong}`);
  // Our own synthesised pops/ticks sit next to the voice clips (the render's public dir).
  for (const [kind, file] of Object.entries(SFX_FILES))
    await writeFile(join(dir, file), toneWav(SFX[kind as keyof typeof SFX]));
  const out = join(dir, 'reel.mp4');
  const thumb = join(dir, 'thumb.jpg');
  // Cover frame: the big hook alone on screen, before the post panel slides in (#506).
  await render(COMPOSITION[script.format], out, { script, track, photos }, dir, {
    file: thumb,
    at: thumbAt(track),
  });
  if (opts.publish) {
    // One line per source: いらすとや appears once however many drawings are used.
    const credits = [...new Set(Object.values(photos).map((p) => p.credit))];
    console.log(await publish(script, track.duration, credits, out, thumb));
  }
  return out;
}

// CLI: make <script.json | sample:card|story|top3> [outDir] [--publish]
if (process.argv[1]?.endsWith('make.ts')) {
  const arg = process.argv[2] ?? 'sample:card';
  const script = arg.startsWith('sample:')
    ? SAMPLES[arg.slice(7) as keyof typeof SAMPLES]
    : (JSON.parse(await readFile(arg, 'utf8')) as Script);
  const rest = process.argv.slice(3).filter((a) => !a.startsWith('--'));
  const dir = resolve(rest[0] ?? `out/${arg.replace(/\W+/g, '-')}`);
  console.log(await make(script, dir, { publish: process.argv.includes('--publish') }));
}
