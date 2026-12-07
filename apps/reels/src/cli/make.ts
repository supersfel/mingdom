import { mkdir, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { checkScript, SAMPLES, type Script } from '../script.ts';
import { findPhotos } from './photos.ts';
import { render } from './render.ts';
import { speak } from './speak.ts';

const COMPOSITION = { card: 'Card', story: 'Story', top3: 'Top3' } as const;

/** Script → photos + voice → mp4. Returns the video path. */
export async function make(script: Script, dir: string, opts: { voice?: 'female' | 'male' } = {}) {
  const errors = checkScript(script);
  if (errors.length) throw new Error(`대본 오류: ${errors.join(' / ')}`);
  await mkdir(dir, { recursive: true });
  const photos = await findPhotos(script, dir);
  const track = await speak(script, dir, opts);
  const out = join(dir, 'reel.mp4');
  await render(COMPOSITION[script.format], out, { script, track, photos }, dir);
  return out;
}

// CLI: make <script.json | sample:card|story|top3> [outDir]
if (process.argv[1]?.endsWith('make.ts')) {
  const arg = process.argv[2] ?? 'sample:card';
  const script = arg.startsWith('sample:')
    ? SAMPLES[arg.slice(7) as keyof typeof SAMPLES]
    : (JSON.parse(await readFile(arg, 'utf8')) as Script);
  const dir = resolve(process.argv[3] ?? `out/${arg.replace(/\W+/g, '-')}`);
  console.log(await make(script, dir));
}
