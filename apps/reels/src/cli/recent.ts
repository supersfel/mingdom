import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import {
  madeToday,
  nextFormat,
  recentReels,
  TOON_TRY_PREFIX,
  toonBlocked,
  toonTryTime,
  type RawRelease,
  slotKey,
  SLOT_PREFIX,
  slotTaken,
} from '../recent.ts';
import { loadStrategy } from './ops-store.ts';
import { shelf } from './stock.ts';

const run = promisify(execFile);
const REPO = 'repos/supersfel/mingdom';

/** Times of recent toon draws, from `reels-spent/toon-…` tags (#621, #631). Empty if they can't be read. */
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

/** Whether this slot is claimed (#1010). False if it can't be read: publishing checks again (#638). */
async function readSlotTaken(now: Date): Promise<boolean> {
  try {
    const { stdout } = await run(
      'gh',
      ['api', `${REPO}/git/matching-refs/tags/${SLOT_PREFIX}${slotKey(now)}`, '--jq', '.[].ref'],
      { timeout: 60_000 },
    );
    return slotTaken(stdout.split(/\r?\n/), now);
  } catch (e) {
    console.warn(`시간대 자리를 못 읽었어요: ${(e as Error).message.slice(0, 200)}`);
    return false;
  }
}

/**
 * Reels made in the last 7 days, today's count and the format the next automatic reel should be
 * (strategy.json shares vs the last 7 days, #603; toon waits 24h after a release or try, #621),
 * for the PC and cloud runs.
 *   node --experimental-strip-types src/cli/recent.ts
 */
export async function recent(now = new Date()) {
  const [{ stdout }, { formats }, tries, taken] = await Promise.all([
    run('gh', ['api', `${REPO}/releases?per_page=100`], {
      timeout: 60_000,
      maxBuffer: 20_000_000,
    }),
    loadStrategy(),
    toonTries(),
    readSlotTaken(now),
  ]);
  // An empty (or unreadable) sims shelf must not cost the slot: the next format takes it (#1023).
  const sims =
    formats.sim > 0
      ? await shelf('sims').then(
          (s) => s.left,
          () => 0,
        )
      : 0;
  const mix = sims > 0 ? formats : { ...formats, sim: 0 };
  const list = recentReels(JSON.parse(stdout) as RawRelease[], now, 7);
  return {
    today: madeToday(list, now),
    slotTaken: taken,
    next: nextFormat(mix, list, now, tries),
    toonReady: !toonBlocked(list, tries, now),
    last7days: list,
  };
}

if (process.argv[1]?.endsWith('recent.ts')) console.log(JSON.stringify(await recent(), null, 2));

/**
 * Claims this slot for one automatic reel (#638). Creating a git ref is atomic on GitHub: when PC
 * and cloud runs race, exactly one gets it and the other is told "already exists". Any other error
 * (network) lets the run go on rather than leave the slot empty.
 */
/** Gives the slot back after a failed run (#663) so a fallback run in the same slot can post. */
export async function releaseSlot(now = new Date()): Promise<void> {
  await run('gh', ['api', '-X', 'DELETE', `${REPO}/git/refs/tags/${SLOT_PREFIX}${slotKey(now)}`], {
    timeout: 60_000,
  });
}

export async function claimSlot(now = new Date()): Promise<boolean> {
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
        `ref=refs/tags/${SLOT_PREFIX}${slotKey(now)}`,
        '-f',
        `sha=${sha.trim()}`,
      ],
      { timeout: 60_000 },
    );
    return true;
  } catch (e) {
    const msg = String((e as { stderr?: string }).stderr ?? (e as Error).message);
    if (/already exists|422/.test(msg)) return false;
    console.warn(`시간대 확보를 못 했지만 계속해요: ${msg.slice(0, 160)}`);
    return true;
  }
}
