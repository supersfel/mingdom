import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { madeToday, nextFormat, recentReels, type RawRelease } from '../recent.ts';
import { loadStrategy } from './ops-store.ts';

const run = promisify(execFile);

/**
 * Reels made in the last 7 days, today's count and the format the next automatic reel should be
 * (strategy.json shares vs the last 7 days, #603), for the PC and cloud runs.
 *   node --experimental-strip-types src/cli/recent.ts
 */
export async function recent(now = new Date()) {
  const [{ stdout }, { formats }] = await Promise.all([
    run('gh', ['api', 'repos/supersfel/mingdom/releases?per_page=100'], {
      timeout: 60_000,
      maxBuffer: 20_000_000,
    }),
    loadStrategy(),
  ]);
  const list = recentReels(JSON.parse(stdout) as RawRelease[], now, 7);
  return { today: madeToday(list, now), next: nextFormat(formats, list, now), last7days: list };
}

if (process.argv[1]?.endsWith('recent.ts')) console.log(JSON.stringify(await recent(), null, 2));
