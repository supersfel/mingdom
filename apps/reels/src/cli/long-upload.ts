/**
 * Uploads a finished long-form video (#767) and writes the link on top of its notes:
 *   pnpm --filter reels long:upload long/<yyyymmdd>-<slug>.json out/long-<slug> [--private]
 * Refuses while the notes say the user has not answered, or when the script changed after the render.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import type { LongScript } from '../long/long.ts';
import {
  episodeDate,
  longMetadata,
  uploadBlock,
  withSources,
  withUploaded,
} from '../long/upload.ts';
import { findUploaded } from '../youtube.ts';
import {
  accessToken,
  myChannelId,
  recentUploads,
  setThumbnail,
  uploadVideo,
} from './youtube-io.ts';

async function main(file: string, dir: string, privacy: 'public' | 'private') {
  const since = episodeDate(file);
  const notesFile = file.replace(/\.json$/, '.md');
  const [script, notes, description, rendered] = await Promise.all([
    readFile(file, 'utf8'),
    readFile(notesFile, 'utf8'),
    readFile(join(dir, 'description.txt'), 'utf8'),
    readFile(join(dir, 'script.json'), 'utf8').catch(() => null),
  ]);
  const block = uploadBlock(notes, script, rendered);
  if (block) return console.log(`롱폼 업로드 안 함: ${block}`);
  const s = JSON.parse(script) as LongScript;
  const meta = longMetadata(s, withSources(description, s), privacy);
  const token = await accessToken();
  const already = findUploaded(
    await recentUploads(token, await myChannelId(token)),
    meta.snippet.title,
    since,
  );
  const id = already?.youtube ?? (await uploadVideo(token, meta, join(dir, 'long.mp4')));
  // Logged first, so the id is known even if a step below fails.
  console.log(
    `${already ? '이미 올라가 있어요' : `올렸어요 (${privacy})`}: https://youtu.be/${id}`,
  );
  await writeFile(notesFile, withUploaded(notes, id));
  // Custom covers need a phone-verified channel; the video is fine without one.
  if (!already)
    await setThumbnail(token, id, join(dir, 'thumb.jpg')).catch((e: Error) =>
      console.warn(`표지는 못 바꿨어요: ${e.message}. 몇 분 뒤 long:cover로 확인해요`),
    );
}

const args = process.argv.slice(2);
const [file, dir] = args.filter((a) => !a.startsWith('--'));
if (!file || !dir) {
  console.error('사용법: long:upload <script.json> <outDir> [--private]');
  process.exit(1);
}
await main(file, resolve(dir), args.includes('--private') ? 'private' : 'public').catch(
  (e: Error) => {
    console.error(e.message);
    process.exit(1);
  },
);
