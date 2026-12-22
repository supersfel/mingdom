// Where the channel's running data lives (#423): the `reels-ops` GitHub release, no database.
//   ops.json       daily snapshot + history (ops:report)
//   strategy.json  cadence, format mix, experiments, decision log (ops:decide)
import { execFile } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { promisify } from 'node:util';
import { DEFAULT_STRATEGY, readStrategy, type HistoryEntry, type Strategy } from '../ops.ts';

const run = promisify(execFile);
export const REPO = 'supersfel/mingdom';
export const OPS_TAG = 'reels-ops';
/** "릴스 운영 일지": weekly decisions are commented here. */
export const JOURNAL_ISSUE = 424;
export const OPS_DIR = 'out/ops';

/** Runs `gh` with these arguments and gives its stdout. */
export type Gh = (args: string[]) => Promise<string>;

const gh: Gh = async (args) =>
  (await run('gh', args, { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 })).stdout;

export async function ensureRelease(exec: Gh = gh): Promise<void> {
  const exists = await exec(['release', 'view', OPS_TAG, '-R', REPO]).then(
    () => true,
    () => false,
  );
  if (exists) return;
  await exec([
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

/** Every release of the repo, newest first (all pages: reels alone pass 100 in a month, #730). */
export async function listReleases<T>(exec: Gh = gh): Promise<T[]> {
  const pages = JSON.parse(
    await exec(['api', '--paginate', '--slurp', `repos/${REPO}/releases?per_page=100`]),
  ) as T[][];
  return pages.flat();
}

const SAVE_TRIES = 4;

/**
 * Writes a reel's release body. It records what already happened on YouTube, so a passing GitHub
 * error is worth waiting out: without the record the next run would do it again (#735).
 */
export async function saveBody(
  id: number,
  body: string,
  exec: Gh = gh,
  wait: (ms: number) => Promise<unknown> = (ms) => new Promise((done) => setTimeout(done, ms)),
): Promise<void> {
  for (let i = 1; ; i++) {
    try {
      await exec(['api', '-X', 'PATCH', `repos/${REPO}/releases/${id}`, '-f', `body=${body}`]);
      return;
    } catch (e) {
      if (i >= SAVE_TRIES) throw e;
      await wait(i * 5_000);
    }
  }
}

const isNotFound = (e: unknown) =>
  /HTTP 404/.test(`${(e as { stderr?: unknown }).stderr ?? ''} ${(e as Error).message}`);

/** Asset ids by name, or none when there is no `reels-ops` release yet. */
async function assetIds(exec: Gh): Promise<Map<string, string>> {
  const out = await exec([
    'api',
    `repos/${REPO}/releases/tags/${OPS_TAG}`,
    '--jq',
    // A cut-off upload leaves a "starter" asset with no content.
    '.assets[] | select(.state == "uploaded") | (.id | tostring) + " " + .name',
  ]).catch((e: unknown) => {
    if (isNotFound(e)) return '';
    throw e;
  });
  return new Map(
    [...out.matchAll(/^(\d+) (.+?)\r?$/gm)].map((m): [string, string] => [m[2]!, m[1]!]),
  );
}

/**
 * The asset parsed as JSON (also saved to out/ops/<name> for the skills to read), or null when it
 * is not there yet. Throws when it cannot be read: callers write the file back, and taking
 * "unreadable" for "empty" would wipe what was collected (#732). REST only (#616): cloud sessions
 * block the GraphQL path that `gh release download` takes.
 */
export async function readAsset(name: string, exec: Gh = gh): Promise<unknown> {
  try {
    const ids = await assetIds(exec);
    const id = ids.get(name) ?? ids.get(`${name}.bak`);
    if (!id) return null;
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
  } catch (e) {
    throw new Error(`${name}을 못 읽었어요 (${(e as Error).message})`, { cause: e });
  }
}

/**
 * Replaces the asset. `--clobber` deletes the old file before sending the new one, so the same
 * content goes up as <name>.bak first: a cut-off upload never leaves us with neither (#732).
 */
export async function writeAsset(name: string, data: unknown, exec: Gh = gh): Promise<void> {
  await mkdir(OPS_DIR, { recursive: true });
  await ensureRelease(exec);
  const text = `${JSON.stringify(data, null, 2)}\n`;
  for (const file of [`${OPS_DIR}/${name}.bak`, `${OPS_DIR}/${name}`]) {
    await writeFile(file, text);
    await exec(['release', 'upload', OPS_TAG, file, '-R', REPO, '--clobber']);
  }
}

/** The strategy to make reels by. Unreadable → the default, so today's reel still gets made. */
export async function loadStrategy(exec: Gh = gh): Promise<Strategy> {
  const raw = await readAsset('strategy.json', exec).catch(() => null);
  if (raw !== null) return readStrategy(raw).strategy;
  // Never silently: the format mix decides what gets made (#616).
  console.error(
    'strategy.json을 못 받아 기본 전략으로 계산했어요 (형식 비중이 실제와 다를 수 있어요)',
  );
  return DEFAULT_STRATEGY;
}

/** The strategy to write back: throws rather than start over from the default (#732). */
export async function strategyToUpdate(exec: Gh = gh): Promise<Strategy> {
  const raw = await readAsset('strategy.json', exec);
  if (raw === null) return DEFAULT_STRATEGY;
  const { strategy, errors } = readStrategy(raw);
  if (errors.length) throw new Error(`strategy.json이 이상해서 멈췄어요: ${errors.join(', ')}`);
  return strategy;
}

/** The daily history kept in ops.json: empty only when there is no file yet (#732). */
export async function loadHistory(exec: Gh = gh): Promise<HistoryEntry[]> {
  const raw = (await readAsset('ops.json', exec)) as { history?: unknown } | null;
  if (raw === null) return [];
  if (!Array.isArray(raw.history)) throw new Error('ops.json에 history가 없어서 멈췄어요');
  return raw.history as HistoryEntry[];
}

export async function commentJournal(body: string): Promise<void> {
  await run('gh', ['api', `repos/${REPO}/issues/${JOURNAL_ISSUE}/comments`, '-f', `body=${body}`]);
}
