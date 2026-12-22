// Where the channel's running data lives (#423): the `reels-ops` GitHub release, no database.
//   ops.json       daily snapshot + history (ops:report)
//   strategy.json  cadence, format mix, experiments, decision log (ops:decide)
import { execFile } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { promisify } from 'node:util';
import { DEFAULT_STRATEGY, readStrategy, type Strategy } from '../ops.ts';

const run = promisify(execFile);
export const REPO = 'supersfel/mingdom';
export const OPS_TAG = 'reels-ops';
/** "릴스 운영 일지": weekly decisions are commented here. */
export const JOURNAL_ISSUE = 424;
export const OPS_DIR = 'out/ops';

export async function ensureRelease(): Promise<void> {
  const exists = await run('gh', ['release', 'view', OPS_TAG, '-R', REPO]).then(
    () => true,
    () => false,
  );
  if (exists) return;
  await run('gh', [
    'release',
    'create',
    OPS_TAG,
    '-R',
    REPO,
    '--prerelease',
    '--title',
    '릴스 운영 지표',
    '--notes',
    'apps/reels `ops:report`·`ops:decide`가 갱신하는 채널 지표(ops.json)와 운영 전략(strategy.json). 사람이 고치지 않아요.',
  ]);
}

/** Runs `gh` with these arguments and gives its stdout. */
export type Gh = (args: string[]) => Promise<string>;

const gh: Gh = async (args) =>
  (await run('gh', args, { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 })).stdout;

/** Every release of the repo, newest first (all pages: reels alone pass 100 in a month, #730). */
export async function listReleases<T>(exec: Gh = gh): Promise<T[]> {
  const pages = JSON.parse(
    await exec(['api', '--paginate', '--slurp', `repos/${REPO}/releases?per_page=100`]),
  ) as T[][];
  return pages.flat();
}

/**
 * The asset parsed as JSON (also saved to out/ops/<name> for the skills to read), or null when it
 * is not there yet or cannot be fetched. REST only (#616): cloud sessions block the GraphQL path
 * that `gh release download` takes, and then the strategy quietly fell back to the default.
 */
export async function readAsset(name: string, exec: Gh = gh): Promise<unknown> {
  try {
    const id = (
      await exec([
        'api',
        `repos/${REPO}/releases/tags/${OPS_TAG}`,
        '--jq',
        `.assets[] | select(.name == "${name}") | .id`,
      ])
    ).trim();
    if (!/^\d+$/.test(id)) return null;
    const text = await exec([
      'api',
      '-H',
      'Accept: application/octet-stream',
      `repos/${REPO}/releases/assets/${id}`,
    ]);
    const data = JSON.parse(text) as unknown;
    await mkdir(OPS_DIR, { recursive: true });
    await writeFile(`${OPS_DIR}/${name}`, text);
    return data;
  } catch {
    return null;
  }
}

export async function writeAsset(name: string, data: unknown): Promise<void> {
  await mkdir(OPS_DIR, { recursive: true });
  const file = `${OPS_DIR}/${name}`;
  await writeFile(file, `${JSON.stringify(data, null, 2)}\n`);
  await ensureRelease();
  await run('gh', ['release', 'upload', OPS_TAG, file, '-R', REPO, '--clobber']);
}

export async function loadStrategy(exec: Gh = gh): Promise<Strategy> {
  const raw = await readAsset('strategy.json', exec);
  if (raw !== null) return readStrategy(raw).strategy;
  // Never silently: the format mix decides what gets made (#616).
  console.error(
    'strategy.json을 못 받아 기본 전략으로 계산했어요 (형식 비중이 실제와 다를 수 있어요)',
  );
  return DEFAULT_STRATEGY;
}

export async function commentJournal(body: string): Promise<void> {
  await run('gh', ['api', `repos/${REPO}/issues/${JOURNAL_ISSUE}/comments`, '-f', `body=${body}`]);
}
