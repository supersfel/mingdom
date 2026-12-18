// The ask list (#325) in one fixed shape (#448). Never edit its body by hand:
//   pnpm --filter hq asks add "인스타 계정 만들기" [--later]
//   pnpm --filter hq asks done "인스타"
//   pnpm --filter hq asks later "인스타"   (or: now "…" — move between sections)
//   pnpm --filter hq asks tidy
// Uses the signed-in gh CLI (REST, works in cloud sessions too).
import { execFile } from 'node:child_process';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import {
  addAsk,
  doneAsk,
  moveAsk,
  parseAsks,
  parseAsksArgs,
  renderAsks,
} from '../src/shared/asks.ts';

const run = promisify(execFile);
const ISSUE = 'repos/supersfel/mingdom/issues/325';
const { cmd, text, later } = parseAsksArgs(process.argv.slice(2));

const { stdout } = await run('gh', ['api', ISSUE, '--jq', '.body']);
let list = parseAsks(stdout);
const today = new Date(Date.now() + 9 * 3_600_000).toISOString().slice(0, 10);
if (cmd === 'add' && text) list = addAsk(list, text, later ? 'later' : 'now');
else if (cmd === 'done' && text) list = doneAsk(list, text, today);
else if ((cmd === 'later' || cmd === 'now') && text) list = moveAsk(list, text, cmd);
else if (cmd !== 'tidy') {
  console.error('usage: asks add "<text>" [--later] | done|later|now "<part of text>" | tidy');
  process.exit(2);
}
const body = renderAsks(list);
if (body !== stdout.replace(/\n$/, '') + '\n' || cmd !== 'tidy') {
  const file = join(mkdtempSync(join(tmpdir(), 'asks-')), 'body.md');
  writeFileSync(file, body);
  await run('gh', ['api', '-X', 'PATCH', ISSUE, '-F', `body=@${file}`]);
}
console.log(
  `지금 ${list.now.length} · 나중 ${list.later.length} · 끝난 ${Math.min(list.done.length, 5)}`,
);
