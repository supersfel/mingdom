import { appendFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { duplicateBlock, publishBlock, toonBlocked, withSlot } from '../recent.ts';
import { releaseBody, simReleaseBody } from '../release.ts';
import { checkScript, lengthError, SAMPLES, type Script } from '../script.ts';
import { SFX, SFX_FILES, toneWav } from '../sfx.ts';
import { withBed } from './bed.ts';
import { loadStrategy } from './ops-store.ts';
import { findCommons, findPhotos } from './photos.ts';
import { drawToon } from './toon-art.ts';
import { publish } from './publish.ts';
import { claimSlot, recent, releaseSlot, toonTries } from './recent.ts';
import { render } from './render.ts';
import { checkSim, isSim, renderSim, type AnySim } from './sim-make.ts';
import { speak } from './speak.ts';
import { thumbAt } from '../track.ts';

const COMPOSITION = {
  card: 'Card',
  story: 'Story',
  top3: 'Top3',
  toon: 'Toon',
  life: 'Life',
} as const;

/** Why this automatic reel must not go out now (day plan or slot already filled, #547), else null. */
async function quotaBlock(): Promise<string | null> {
  const [{ last7days }, { perDay }] = await Promise.all([recent(), loadStrategy()]);
  return publishBlock(last7days, new Date(), perDay);
}

/**
 * Whether to try drawing new toon panels (#621): within 24 hours of the last drawn toon the free
 * quota is likely spent, so skip straight to the panel library (#633) instead of failing.
 */
async function canDraw(): Promise<boolean> {
  const [{ last7days }, tries] = await Promise.all([recent(), toonTries()]);
  return !toonBlocked(last7days, tries, new Date());
}

/** Says so out loud (log + Actions summary) instead of skipping without a trace. */
async function skipped(reason: string): Promise<null> {
  const line = `릴스 게시 안 함: ${reason}`;
  console.log(line);
  const summary = process.env.GITHUB_STEP_SUMMARY;
  if (summary) await appendFile(summary, `${line}\n`);
  return null;
}

type Opts = { voice?: 'female' | 'male'; publish?: boolean; quota?: boolean };

/**
 * Script → photos + voice → mp4 (a sim draws itself, #1023). Returns the video path, or null when
 * `quota` stopped an automatic reel (app requests pass no quota).
 */
export async function make(
  script: Script | AnySim,
  dir: string,
  opts: Opts = {},
): Promise<string | null> {
  const errors = isSim(script) ? checkSim(script) : checkScript(script);
  if (errors.length) throw new Error(`대본 오류: ${errors.join(' / ')}`);
  // Check before spending minutes rendering…
  const early = opts.publish && opts.quota ? await quotaBlock() : null;
  if (early) return skipped(early);
  if (!(opts.publish && opts.quota)) return build(script, dir, opts);
  // The 40-minute check above races when PC and cloud start together (#638): claim the slot
  // atomically, and give it back if this run fails before posting (#663).
  const slot = new Date();
  const held = await withSlot(
    () => claimSlot(slot),
    () => releaseSlot(slot),
    async () => ({ out: await build(script, dir, opts) }),
  );
  return held
    ? held.out
    : skipped('같은 시간대를 다른 실행(PC/클라우드)이나 롱폼 예고가 먼저 맡았어요');
}

/** Render (and publish) once the slot question is settled. Null when the late check stopped it. */
async function build(script: Script | AnySim, dir: string, opts: Opts): Promise<string | null> {
  if (isSim(script)) {
    const { out, thumb, seconds } = await renderSim(script, dir);
    const body = simReleaseBody(script, seconds);
    return post({ title: script.title, format: 'sim', body }, out, thumb, opts);
  }
  await mkdir(dir, { recursive: true });
  // Toon reels draw their own panels (#545); the others look for photos and drawings.
  const photos =
    script.format === 'toon'
      ? await drawToon(script, dir, { draw: !opts.publish || (await canDraw()) })
      : script.format === 'life'
        ? await findCommons(script, dir)
        : await findPhotos(script, dir);
  const track = await speak(script, dir, opts);
  // The estimate is rough; the real voice decides. Too long → no render, shorten the script.
  const tooLong = lengthError(track.duration, script.format, { real: true });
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
  await withBed(out);
  // One line per source: いらすとや appears once however many drawings are used.
  const credits = [...new Set(Object.values(photos).map((p) => p.credit))];
  const body = releaseBody(script, track.duration, credits);
  return post({ title: script.title, format: script.format, body }, out, thumb, opts);
}

/** Publishes a rendered reel if asked. The video's path, or null when a late check stopped it. */
async function post(
  reel: Parameters<typeof publish>[0],
  out: string,
  thumb: string,
  opts: Opts,
): Promise<string | null> {
  if (!opts.publish) return out;
  // …and again right before publishing: another run may have filled the slot meanwhile.
  const late = opts.quota ? await quotaBlock() : null;
  if (late) return skipped(late);
  // Requests too: a retried run must not post the same reel twice (#691).
  const twice = duplicateBlock((await recent()).last7days, reel.title);
  if (twice) return skipped(twice);
  console.log(await publish(reel, out, thumb));
  return out;
}

// CLI: make <script.json | sample:card|story|top3> [outDir] [--publish] [--quota]
if (process.argv[1]?.endsWith('make.ts')) {
  const arg = process.argv[2] ?? 'sample:card';
  const script = arg.startsWith('sample:')
    ? SAMPLES[arg.slice(7) as keyof typeof SAMPLES]
    : (JSON.parse(await readFile(arg, 'utf8')) as Script | AnySim);
  const rest = process.argv.slice(3).filter((a) => !a.startsWith('--'));
  const dir = resolve(rest[0] ?? `out/${arg.replace(/\W+/g, '-')}`);
  const opts = {
    publish: process.argv.includes('--publish'),
    quota: process.argv.includes('--quota'),
  };
  console.log((await make(script, dir, opts)) ?? '게시하지 않았어요');
}
