// One-time, on the PC (2026-12-12): copies the YouTube client and refresh token from
// %USERPROFILE%\.mingdom into the repo's Actions secrets, so reels upload without the PC.
// Values go to `gh secret set` on stdin; nothing is printed or written.
import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { loadSecrets } from './youtube-io.ts';

const REPO = 'supersfel/mingdom';

function setSecret(name: string, value: string): Promise<void> {
  return new Promise((ok, fail) => {
    const child = execFile('gh', ['secret', 'set', name, '--repo', REPO], (err) =>
      err ? fail(new Error(`${name}: gh secret set failed`)) : ok(),
    );
    child.stdin?.end(value);
  });
}

const { clientId, clientSecret } = await loadSecrets();
const saved = JSON.parse(
  await readFile(join(homedir(), '.mingdom', 'youtube-token.json'), 'utf8').catch(() => '{}'),
) as { refresh_token?: string };
if (!saved.refresh_token) throw new Error('not connected: run youtube:auth first');
await setSecret('YOUTUBE_CLIENT_ID', clientId);
await setSecret('YOUTUBE_CLIENT_SECRET', clientSecret);
await setSecret('YOUTUBE_REFRESH_TOKEN', saved.refresh_token);
console.log('유튜브 연결 정보를 레포 비밀값 3개로 넣었어요. 이제 PC 없이도 올라가요.');
