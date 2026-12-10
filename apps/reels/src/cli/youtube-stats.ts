// Records YouTube view counts on every uploaded reel (#403), so hq shows them without anyone
// reading YouTube Studio:  pnpm --filter reels youtube:stats
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { withStats } from '../stats.ts';
import { readUpload, statsFromApi } from '../youtube.ts';
import { accessToken, videoStats } from './youtube-io.ts';

const run = promisify(execFile);
const REPO = 'supersfel/mingdom';
const TAG = /^reels\/[0-9]{8}-[0-9]{4}-[a-z0-9]+$/;

interface Release {
  id: number;
  tag_name: string;
  body: string | null;
}

const { stdout } = await run('gh', ['api', `repos/${REPO}/releases?per_page=50`]);
const uploaded = (JSON.parse(stdout) as Release[])
  .filter((r) => TAG.test(r.tag_name))
  .map((r) => ({ r, up: readUpload(r.body ?? '') }))
  .filter((x): x is { r: Release; up: NonNullable<typeof x.up> } => x.up !== null);
if (!uploaded.length) {
  console.log('youtube: no uploaded reels yet');
} else {
  const stats = statsFromApi(
    await videoStats(
      await accessToken(),
      uploaded.map((x) => x.up.youtube),
    ),
  );
  const today = new Date().toISOString().slice(0, 10);
  for (const { r, up } of uploaded) {
    const s = stats[up.youtube];
    if (!s) continue;
    const body = withStats(r.body ?? '', { youtube: s.views }, today);
    if (body === r.body) continue;
    await run('gh', ['api', '-X', 'PATCH', `repos/${REPO}/releases/${r.id}`, '-f', `body=${body}`]);
    console.log(`${r.tag_name}: ${s.views} views, ${s.likes} likes, ${s.comments} comments`);
  }
}
