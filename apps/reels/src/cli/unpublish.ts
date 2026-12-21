import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { SLOT_PREFIX, slotsToFree } from '../recent.ts';
import { readUpload } from '../youtube.ts';

const run = promisify(execFile);
const REPO = 'supersfel/mingdom';

/**
 * Deletes a just-published reel so it can be remade (#700): the release and its tag, plus the time
 * slot tag (#638) its run claimed — otherwise the remake is told another run took the slot. A slot
 * another reel still fills stays claimed. Refuses once the reel is on YouTube: a remake would post
 * it twice there.
 *   node --experimental-strip-types src/cli/unpublish.ts reels/20261221-1910-card
 */
export async function unpublish(tag: string): Promise<string[]> {
  if (!/^reels\/\d{8}-\d{4}-[a-z0-9]+$/.test(tag)) throw new Error(`릴스 태그가 아니에요: ${tag}`);
  const { stdout: body } = await run(
    'gh',
    ['api', `repos/${REPO}/releases/tags/${tag}`, '--jq', '.body // ""'],
    { timeout: 60_000 },
  );
  if (readUpload(body)) throw new Error(`이미 유튜브에 올라간 릴스라 지우지 않아요: ${tag}`);
  await run('gh', ['release', 'delete', tag, '--repo', REPO, '--yes', '--cleanup-tag'], {
    timeout: 60_000,
  });
  const { stdout } = await run(
    'gh',
    ['api', `repos/${REPO}/releases?per_page=100`, '--jq', '.[].tag_name'],
    { timeout: 60_000, maxBuffer: 20_000_000 },
  );
  const freed: string[] = [];
  for (const key of slotsToFree(tag, stdout.split('\n').filter(Boolean))) {
    try {
      await run('gh', ['api', '-X', 'DELETE', `repos/${REPO}/git/refs/tags/${SLOT_PREFIX}${key}`], {
        timeout: 60_000,
      });
      freed.push(key);
    } catch {
      // No such slot tag (a request reel, or never claimed): nothing to give back.
    }
  }
  return freed;
}

if (process.argv[1]?.endsWith('unpublish.ts')) {
  const tag = process.argv[2];
  if (!tag) throw new Error('사용법: pnpm unpublish reels/20261221-1910-card');
  const freed = await unpublish(tag);
  console.log(`지웠어요: ${tag}${freed.length ? ` · 시간대 풀림: ${freed.join(', ')}` : ''}`);
}
