/**
 * Renders a "만약 ~하면?" sim Short (#1017): `pnpm -s sim:make sims/0001-ramen.json out/sim-ramen`.
 * Writes reel.mp4, thumb.jpg and description.txt (question, sources, what was staged); with --look
 * only look.jpg, a strip of stills.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { padWav } from '../sim-music.ts';
import { planSim, simErrors, type SimScript } from '../sim.ts';
import { clockErrors, planClock, type ClockScript } from '../clock.ts';
import { simCaption } from '../release.ts';
import { SFX, toneWav } from '../sfx.ts';
import { withLoudness } from './bed.ts';
import { render, stills } from './render.ts';
import sharp from 'sharp';

export type AnySim = SimScript | ClockScript;
export const isSim = (s: unknown): s is AnySim =>
  ['sim', 'clock'].includes((s as { kind?: string } | null)?.kind ?? '');

export const checkSim = (s: AnySim): string[] =>
  s.kind === 'clock' ? clockErrors(s) : simErrors(s);

/** Script → reel.mp4, thumb.jpg, description.txt in `dir`. Needs no network. */
export async function renderSim(
  script: AnySim,
  dir: string,
): Promise<{ out: string; thumb: string; seconds: number }> {
  const errs = checkSim(script);
  if (errs.length) throw new Error(`대본 오류: ${errs.join(' / ')}`);
  await mkdir(dir, { recursive: true });
  const seconds = script.kind === 'clock' ? planClock(script).total : planSim(script).total;
  await writeFile(join(dir, 'sim-pad.wav'), padWav(seconds));
  await writeFile(join(dir, 'sfx-tick.wav'), toneWav(SFX.tick));
  await writeFile(join(dir, 'description.txt'), simCaption(script));
  const out = join(dir, 'reel.mp4');
  const thumb = join(dir, 'thumb.jpg');
  const id = script.kind === 'clock' ? 'Clock' : 'Sim';
  await render(id, out, { script, sound: true }, dir, { file: thumb, at: 22 });
  await withLoudness(out);
  return { out, thumb, seconds };
}

/** The moments worth a look before a full render: opening, pace, answers, closing question. */
const LOOK = {
  Sim: [0, 6, 31, 35, 44, 50, 55],
  Clock: [0, 0.6, 1.3, 7, 33, 45, 49, 54],
};

/** One strip of stills (look.jpg), so a script can be checked in seconds (#1023). */
export async function lookSim(script: AnySim, dir: string): Promise<string> {
  const errs = checkSim(script);
  if (errs.length) throw new Error(`대본 오류: ${errs.join(' / ')}`);
  await mkdir(dir, { recursive: true });
  const id = script.kind === 'clock' ? 'Clock' : 'Sim';
  const files = await stills(id, dir, LOOK[id], { script, sound: false }, dir);
  const [w, h] = [360, 640];
  const parts = await Promise.all(files.map((f) => sharp(f).resize(w, h).toBuffer()));
  const out = join(dir, 'look.jpg');
  await sharp({ create: { width: w * parts.length, height: h, channels: 3, background: '#000' } })
    .composite(parts.map((input, i) => ({ input, left: i * w, top: 0 })))
    .jpeg({ quality: 82 })
    .toFile(out);
  return out;
}

if (process.argv[1]?.endsWith('sim-make.ts')) {
  const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
  const file = args[0] ?? 'sims/0002-births.json';
  const dir = resolve(args[1] ?? `out/sim-${file.replace(/\W+/g, '-')}`);
  const script = JSON.parse(await readFile(file, 'utf8')) as AnySim;
  console.log(
    process.argv.includes('--look')
      ? await lookSim(script, dir)
      : (await renderSim(script, dir)).out,
  );
}
