import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { madeToday, recentReels, type RawRelease } from '../recent.ts';

const run = promisify(execFile);

/**
 * Reels made in the last 7 days and today's count, for the daily run (no repeats, 3 a day).
 *   node --experimental-strip-types src/cli/recent.ts
 */
export async function recent(now = new Date()) {
  const { stdout } = await run('gh', ['api', 'repos/supersfel/mingdom/releases?per_page=100'], {
    timeout: 60_000,
    maxBuffer: 20_000_000,
  });
  const list = recentReels(JSON.parse(stdout) as RawRelease[], now, 7);
  return { today: madeToday(list, now), last7days: list };
}

if (process.argv[1]?.endsWith('recent.ts')) console.log(JSON.stringify(await recent(), null, 2));
