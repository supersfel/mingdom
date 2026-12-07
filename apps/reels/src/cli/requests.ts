import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import {
  doneComment,
  MAKING_LABEL,
  readRequest,
  REQUEST_LABEL,
  type RequestIssue,
} from '../requests.ts';

const run = promisify(execFile);
const REPO = 'repos/supersfel/mingdom';

/** REST through the signed-in `gh` (no token in code); arguments go to gh directly, no shell. */
async function api(path: string, args: string[] = []): Promise<string> {
  const { stdout } = await run('gh', ['api', `${REPO}/${path}`, ...args], { timeout: 60_000 });
  return stdout;
}

export async function openRequests() {
  const issues = JSON.parse(
    await api(`issues?labels=${encodeURIComponent(REQUEST_LABEL)}&state=open&per_page=30`),
  ) as (RequestIssue & { pull_request?: unknown })[];
  return issues
    .filter((i) => !i.pull_request)
    .map(readRequest)
    .filter((r) => r !== null)
    .sort((a, b) => a.number - b.number);
}

/** hq shows it as "만드는 중" from now on. */
export async function take(n: number) {
  await api(`issues/${n}/labels`, ['-f', `labels[]=${MAKING_LABEL}`]);
}

export async function done(n: number, releaseUrl: string) {
  await api(`issues/${n}/comments`, ['-f', `body=${doneComment(releaseUrl)}`]);
  await api(`issues/${n}`, ['-X', 'PATCH', '-f', 'state=closed', '-f', 'state_reason=completed']);
}

// CLI: requests [list] | take <n> | done <n> <release url>
if (process.argv[1]?.endsWith('requests.ts')) {
  const [cmd = 'list', n, url] = process.argv.slice(2);
  const num = Number(n);
  if (cmd === 'list') console.log(JSON.stringify(await openRequests(), null, 2));
  else if (cmd === 'take' && Number.isInteger(num)) await take(num);
  else if (cmd === 'done' && Number.isInteger(num) && url?.startsWith('https://github.com/'))
    await done(num, url);
  else {
    console.error('사용법: requests [list] | take <번호> | done <번호> <릴리스 URL>');
    process.exitCode = 1;
  }
}
