import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { kstDay } from '../recent.ts';
import { parseStatsArgs, withStats } from '../stats.ts';

const run = promisify(execFile);
const REPO = 'supersfel/mingdom';
const TAG = /^reels\/[0-9]{8}-[0-9]{4}-[a-z0-9]+$/;

/**
 * Records view counts on a reel's release (#321):
 *   pnpm -s stats reels/20261208-1606-story youtube=1200 instagram=340 tiktok=1.2만
 * Apps left out keep their last number. hq shows the total on the reel's card.
 */
async function main(tag: string | undefined, args: string[]) {
  if (!tag || !TAG.test(tag))
    throw new Error('첫 인자는 릴스 태그예요 (예: reels/20261208-1606-story)');
  const views = parseStatsArgs(args);
  if (!Object.keys(views).length) throw new Error('youtube=숫자 처럼 하나 이상 적어 주세요');
  // gh without a shell: the tag is checked above and passed as one argument.
  const { stdout } = await run('gh', [
    'api',
    `repos/${REPO}/releases/tags/${tag}`,
    '--jq',
    '.id,.body',
  ]);
  const [id, ...bodyLines] = stdout.split('\n');
  const body = withStats(bodyLines.join('\n'), views, kstDay(Date.now()));
  await run('gh', ['api', '-X', 'PATCH', `repos/${REPO}/releases/${id}`, '-f', `body=${body}`]);
  console.log(`${tag}: ${JSON.stringify(views)}`);
}

if (process.argv[1]?.endsWith('stats.ts')) {
  await main(process.argv[2], process.argv.slice(3)).catch((e: Error) => {
    console.error(e.message);
    process.exit(1);
  });
}
