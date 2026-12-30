/**
 * Uploads a finished long-form video (#767) and writes the link on top of its notes:
 *   pnpm --filter reels long:upload long/<yyyymmdd>-<slug>.json out/long-<slug> [--private]
 * Refuses while the notes say the user has not answered, or when the script changed after the render.
 * A public upload also waits until it is 2 hours clear of every other video (#656, #905) and a day
 * after the previous episode (#1084).
 */
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import type { LongScript } from '../long/long.ts';
import { publishedAt } from '../long/stats.ts';
import { episodeId } from '../long/teaser.ts';
import {
  episodeDate,
  longMetadata,
  longWaitMs,
  previousEpisode,
  uploadBlock,
  uploadTimes,
  withPrevious,
  withSources,
  withUploaded,
  type Episode,
} from '../long/upload.ts';
import { findUploaded } from '../youtube.ts';
import { withBed } from './bed.ts';
import {
  accessToken,
  myChannelId,
  recentUploads,
  setThumbnail,
  uploadVideo,
} from './youtube-io.ts';

/** The episodes next to this one whose notes have an upload link. */
async function uploadedEpisodes(dir: string): Promise<Episode[]> {
  const notes = (await readdir(dir)).filter((f) => /^\d{8}-.*\.md$/.test(f));
  const found = await Promise.all(
    notes.map(async (f) => {
      const id = episodeId(await readFile(join(dir, f), 'utf8'));
      if (!id) return [];
      const script = await readFile(join(dir, f.replace(/\.md$/, '.json')), 'utf8');
      return [{ title: (JSON.parse(script) as LongScript).title, id }];
    }),
  );
  return found.flat();
}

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
  const token = await accessToken();
  const [mine, episodes] = await Promise.all([
    myChannelId(token).then((id) => recentUploads(token, id)),
    uploadedEpisodes(dirname(file)),
  ]);
  const at = publishedAt(mine);
  const prev = previousEpisode(episodes, at);
  const meta = longMetadata(s, withPrevious(withSources(description, s), prev), privacy);
  const already = findUploaded(mine, meta.snippet.title, since);
  const last = prev ? at.get(prev.id)! : null;
  const wait =
    already || privacy === 'private' ? 0 : longWaitMs(uploadTimes(mine), last, new Date());
  if (wait > 0)
    return console.log(
      `롱폼 업로드 안 함: 롱폼은 하루 한 편, 다른 영상과는 2시간 넘게 떨어지게 ${Math.ceil(wait / 60_000)}분 뒤에 올려요 (#656, #1084)`,
    );
  // Episodes rendered before #1018 have only the voice.
  if (!already) await withBed(join(dir, 'long.mp4'));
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
