// Starts the comment thread on every uploaded reel that has none from us yet (#432):
//   pnpm --filter reels youtube:comment
// Posts the reel's vote question as the channel's first comment, then marks the release so it is
// never posted twice. A reel booked for later waits until it is public (#1052). Private uploads are
// skipped by YouTube's own rules (comment fails → logged).
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { readSeeded, readUpload, seedCommentText, withSeeded } from '../youtube.ts';
import { REPO, saveBody } from './ops-store.ts';
import { accessToken, postComment } from './youtube-io.ts';

const run = promisify(execFile);
const TAG = /^reels\/[0-9]{8}-[0-9]{4}-[a-z0-9]+$/;

interface Release {
  id: number;
  tag_name: string;
  body: string | null;
}

const { stdout } = await run('gh', ['api', `repos/${REPO}/releases?per_page=30`]);
const todo = (JSON.parse(stdout) as Release[]).filter((r) => {
  const up = readUpload(r.body ?? '');
  return TAG.test(r.tag_name) && up && Date.parse(up.at) <= Date.now() && !readSeeded(r.body ?? '');
});
if (!todo.length) console.log('comment: nothing to do');
let token: string | null = null;
// At most 3 a run (50 quota each).
for (const r of todo.slice(0, 3)) {
  const body = r.body ?? '';
  const up = readUpload(body)!;
  const text = seedCommentText(body);
  if (!text) continue;
  token ??= await accessToken();
  try {
    await postComment(token, up.youtube, text);
  } catch (e) {
    const msg = (e as Error).message;
    // 403 = the token predates the comment scope: reconnect once (pnpm youtube:auth).
    console.log(
      `${r.tag_name}: ${msg}${msg.endsWith('403') ? ' (댓글 권한 없음: 유튜브 다시 연결 필요)' : ''}`,
    );
    continue;
  }
  const next = withSeeded(body, { youtube: up.youtube, at: new Date().toISOString() });
  await saveBody(r.id, next);
  console.log(`${r.tag_name}: commented`);
}
