/**
 * Renders a "만약 ~하면?" sim Short (#1017): `pnpm -s sim:make sims/0001-ramen.json out/sim-ramen`.
 * Writes reel.mp4, thumb.jpg and description.txt (question, sources, what was staged).
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { padWav } from '../sim-music.ts';
import { planSim, simErrors, type SimScript } from '../sim.ts';
import { clockErrors, planClock, type ClockScript } from '../clock.ts';
import { SFX, toneWav } from '../sfx.ts';
import { render } from './render.ts';

export function simDescription(s: SimScript | ClockScript): string {
  return [
    s.title,
    '',
    s.ask,
    '',
    '자료',
    ...s.sources.map((x) => `- ${x}`),
    '',
    '가정·연출',
    ...s.assume.map((x) => `- ${x}`),
    '',
    '#만약에 #시뮬레이션 #쇼츠',
  ].join('\n');
}

if (process.argv[1]?.endsWith('sim-make.ts')) {
  const file = process.argv[2] ?? 'sims/0001-ramen.json';
  const script = JSON.parse(await readFile(file, 'utf8')) as SimScript | ClockScript;
  const clock = script.kind === 'clock';
  const errs = clock ? clockErrors(script) : simErrors(script);
  if (errs.length) throw new Error(`대본 오류: ${errs.join(' / ')}`);
  const dir = resolve(process.argv[3] ?? `out/sim-${file.replace(/\W+/g, '-')}`);
  await mkdir(dir, { recursive: true });
  const total = clock ? planClock(script).total : planSim(script).total;
  await writeFile(join(dir, 'sim-pad.wav'), padWav(total));
  await writeFile(join(dir, 'sfx-tick.wav'), toneWav(SFX.tick));
  await writeFile(join(dir, 'description.txt'), simDescription(script));
  const out = join(dir, 'reel.mp4');
  await render(clock ? 'Clock' : 'Sim', out, { script, sound: true }, dir, {
    file: join(dir, 'thumb.jpg'),
    at: clock ? 22 : 22,
  });
  console.log(out);
}
