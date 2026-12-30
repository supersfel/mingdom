// Uploads a reel's video to my YouTube channel as a Short (public; --private to hold it) and
// records the video id on its release (#394, #403):
//   pnpm --filter reels upload [reels/20261210-0906-card] [--private] [--no-hold] [--now]
// Without a tag: the newest reel that has no upload yet. Already-uploaded reels are skipped, so
// the scheduled run can call this every time. Waits out UPLOAD_GAP_MS after the last upload
// (#656: back-to-back uploads get no Shorts exposure). A reel uploaded in the morning is booked to
// open at 15:40 (#1052); --no-hold opens it right away (app requests). --now skips both.
import { execFile } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import {
  findUploaded,
  goesPublicAt,
  readUpload,
  uploadMetadata,
  uploadWaitMs,
  withUpload,
} from '../youtube.ts';
import { REPO, saveBody } from './ops-store.ts';
import { accessToken, myChannelId, recentUploads, uploadVideo } from './youtube-io.ts';

const run = promisify(execFile);
const TAG = /^reels\/[0-9]{8}-[0-9]{4}-[a-z0-9]+$/;

interface Release {
  id: number;
  tag_name: string;
  name: string;
  body: string;
  published_at: string;
}

async function recentReels(): Promise<Release[]> {
  const { stdout } = await run('gh', ['api', `repos/${REPO}/releases?per_page=30`]);
  return (JSON.parse(stdout) as Release[]).filter((r) => TAG.test(r.tag_name));
}

async function release(tag: string | undefined, recent: Release[]): Promise<Release | null> {
  if (tag) {
    if (!TAG.test(tag)) throw new Error('태그 형식: reels/20261210-0906-card');
    const { stdout } = await run('gh', ['api', `repos/${REPO}/releases/tags/${tag}`]);
    return JSON.parse(stdout) as Release;
  }
  return recent.find((r) => !readUpload(r.body ?? '')) ?? null;
}

async function main(
  tag: string | undefined,
  privacy: 'public' | 'private',
  { now, hold }: { now: boolean; hold: boolean },
) {
  const recent = await recentReels();
  const r = await release(tag, recent);
  if (!r) return console.log('youtube: nothing new to upload');
  if (readUpload(r.body ?? '')) return console.log(`${r.tag_name}: already uploaded`);
  const opens = hold && !now && privacy === 'public' ? goesPublicAt(new Date()) : null;
  const meta = uploadMetadata(r.name, r.body ?? '', privacy, opens);
  const token = await accessToken();
  // Uploaded before but the record was lost: write it down instead of posting it twice (#735).
  const already = findUploaded(
    await recentUploads(token, await myChannelId(token)),
    meta.snippet.title,
    r.published_at,
  );
  if (already) {
    await saveBody(r.id, withUpload(r.body ?? '', already));
    return console.log(
      `${r.tag_name}: 이미 올라가 있어서 기록만 했어요 https://youtu.be/${already.youtube}`,
    );
  }
  const wait = now
    ? 0
    : uploadWaitMs(
        recent.map((x) => x.body ?? ''),
        opens ? new Date(opens) : new Date(),
      );
  if (wait > 0) {
    return console.log(
      `${r.tag_name}: 마지막 업로드와 너무 가까워 이번엔 건너뛰어요 (${Math.ceil(wait / 60_000)}분 남음, #656)`,
    );
  }
  const dir = await mkdtemp(join(tmpdir(), 'reel-up-'));
  try {
    await run(
      'gh',
      ['release', 'download', r.tag_name, '--repo', REPO, '-p', 'reel.mp4', '-D', dir],
      {
        timeout: 300_000,
      },
    );
    const id = await uploadVideo(token, meta, join(dir, 'reel.mp4'));
    // Logged first, so the id is in the run's log even if the record below fails.
    console.log(
      `${r.tag_name}: uploaded ${opens ? `booked for ${opens}` : privacy} https://youtu.be/${id}`,
    );
    const body = withUpload(r.body ?? '', {
      youtube: id,
      at: opens ?? new Date().toISOString(),
    });
    await saveBody(r.id, body);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

if (process.argv[1]?.endsWith('upload.ts')) {
  const args = process.argv.slice(2);
  const tag = args.find((a) => !a.startsWith('--'));
  await main(tag, args.includes('--private') ? 'private' : 'public', {
    now: args.includes('--now'),
    hold: !args.includes('--no-hold'),
  }).catch((e: Error) => {
    console.error(e.message);
    process.exit(1);
  });
}
