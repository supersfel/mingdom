import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import {
  madeToday,
  nextFormat,
  recentReels,
  TOON_TRY_PREFIX,
  toonBlocked,
  toonTryTag,
  toonTryTime,
  type RawRelease,
} from '../recent.ts';
import { loadStrategy } from './ops-store.ts';

const run = promisify(execFile);
const REPO = 'repos/supersfel/mingdom';

/** Times of recent toon draws, from `reels-try/toon-…` tags (#621). Empty if they can't be read. */
export async function toonTries(): Promise<string[]> {
  try {
    const { stdout } = await run(
      'gh',
      ['api', `${REPO}/git/matching-refs/tags/${TOON_TRY_PREFIX}`, '--jq', '.[].ref'],
      { timeout: 60_000 },
    );
    return stdout
      .split('\n')
      .map((r) => toonTryTime(r.trim()))
      .filter((t): t is string => t !== null);
  } catch (e) {
    console.warn(`만화 썰 시도 기록을 못 읽었어요: ${(e as Error).message.slice(0, 200)}`);
    return [];
  }
}

/** Leaves a try tag before drawing (#621). A failure only warns: the draw itself matters more. */
export async function markToonTry(now = new Date()): Promise<void> {
  try {
    const { stdout: sha } = await run('gh', ['api', `${REPO}/commits/main`, '--jq', '.sha'], {
      timeout: 60_000,
    });
    await run(
      'gh',
      [
        'api',
        '-X',
        'POST',
        `${REPO}/git/refs`,
        '-f',
        `ref=refs/tags/${toonTryTag(now)}`,
        '-f',
        `sha=${sha.trim()}`,
      ],
      { timeout: 60_000 },
    );
  } catch (e) {
    console.warn(`만화 썰 시도 기록을 못 남겼어요: ${(e as Error).message.slice(0, 200)}`);
  }
}

/**
 * Reels made in the last 7 days, today's count and the format the next automatic reel should be
 * (strategy.json shares vs the last 7 days, #603; toon waits 24h after a release or try, #621),
 * for the PC and cloud runs.
 *   node --experimental-strip-types src/cli/recent.ts
 */
export async function recent(now = new Date()) {
  const [{ stdout }, { formats }, tries] = await Promise.all([
    run('gh', ['api', `${REPO}/releases?per_page=100`], {
      timeout: 60_000,
      maxBuffer: 20_000_000,
    }),
    loadStrategy(),
    toonTries(),
  ]);
  const list = recentReels(JSON.parse(stdout) as RawRelease[], now, 7);
  return {
    today: madeToday(list, now),
    next: nextFormat(formats, list, now, tries),
    toonReady: !toonBlocked(list, tries, now),
    last7days: list,
  };
}

if (process.argv[1]?.endsWith('recent.ts')) console.log(JSON.stringify(await recent(), null, 2));
