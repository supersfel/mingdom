// Where the channel's running data lives (#423): the `reels-ops` GitHub release, no database.
//   ops.json       daily snapshot + history (ops:report)
//   strategy.json  cadence, format mix, experiments, decision log (ops:decide)
import { execFile } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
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

/** The asset parsed as JSON, or null when it is not there yet. */
export async function readAsset(name: string): Promise<unknown> {
  await mkdir(OPS_DIR, { recursive: true });
  const ok = await run('gh', [
    'release',
    'download',
    OPS_TAG,
    '-R',
    REPO,
    '-p',
    name,
    '-D',
    OPS_DIR,
    '--clobber',
  ]).then(
    () => true,
    () => false,
  );
  if (!ok) return null;
  try {
    return JSON.parse(await readFile(`${OPS_DIR}/${name}`, 'utf8')) as unknown;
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

export async function loadStrategy(): Promise<Strategy> {
  const raw = await readAsset('strategy.json');
  return raw === null ? DEFAULT_STRATEGY : readStrategy(raw).strategy;
}

export async function commentJournal(body: string): Promise<void> {
  await run('gh', ['api', `repos/${REPO}/issues/${JOURNAL_ISSUE}/comments`, '-f', `body=${body}`]);
}
