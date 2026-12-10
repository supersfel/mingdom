// Uploads a reel's video to my YouTube channel as a Short (public; --private to hold it) and
// records the video id on its release (#394, #403):
//   pnpm --filter reels upload [reels/20261210-0906-card] [--private]
// Without a tag: the newest reel that has no upload yet. Already-uploaded reels are skipped, so
// the scheduled run can call this every time.
import { execFile } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { readUpload, uploadMetadata, withUpload } from '../youtube.ts';
import { accessToken, uploadVideo } from './youtube-io.ts';

const run = promisify(execFile);
const REPO = 'supersfel/mingdom';
const TAG = /^reels\/[0-9]{8}-[0-9]{4}-[a-z0-9]+$/;

interface Release {
  id: number;
  tag_name: string;
  name: string;
  body: string;
}

async function release(tag: string | undefined): Promise<Release | null> {
  if (tag) {
    if (!TAG.test(tag)) throw new Error('태그 형식: reels/20261210-0906-card');
    const { stdout } = await run('gh', ['api', `repos/${REPO}/releases/tags/${tag}`]);
    return JSON.parse(stdout) as Release;
  }
  const { stdout } = await run('gh', ['api', `repos/${REPO}/releases?per_page=30`]);
  const list = (JSON.parse(stdout) as Release[]).filter((r) => TAG.test(r.tag_name));
  return list.find((r) => !readUpload(r.body ?? '')) ?? null;
}

async function main(tag: string | undefined, privacy: 'public' | 'private') {
  const r = await release(tag);
  if (!r) return console.log('youtube: nothing new to upload');
  if (readUpload(r.body ?? '')) return console.log(`${r.tag_name}: already uploaded`);
  const dir = await mkdtemp(join(tmpdir(), 'reel-up-'));
  try {
    await run(
      'gh',
      ['release', 'download', r.tag_name, '--repo', REPO, '-p', 'reel.mp4', '-D', dir],
      {
        timeout: 300_000,
      },
    );
    const id = await uploadVideo(
      await accessToken(),
      uploadMetadata(r.name, r.body ?? '', privacy),
      join(dir, 'reel.mp4'),
    );
    const body = withUpload(r.body ?? '', { youtube: id, at: new Date().toISOString() });
    await run('gh', ['api', '-X', 'PATCH', `repos/${REPO}/releases/${r.id}`, '-f', `body=${body}`]);
    console.log(`${r.tag_name}: uploaded ${privacy} https://youtu.be/${id}`);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

if (process.argv[1]?.endsWith('upload.ts')) {
  const args = process.argv.slice(2);
  const tag = args.find((a) => !a.startsWith('--'));
  await main(tag, args.includes('--private') ? 'private' : 'public').catch((e: Error) => {
    console.error(e.message);
    process.exit(1);
  });
}
