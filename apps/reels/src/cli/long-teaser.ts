/**
 * The vertical Short that leads to a long-form episode (#833):
 *   pnpm --filter reels long:teaser make   long/teasers/<episode>.json out/teaser-<slug> [--look]
 *   pnpm --filter reels long:teaser upload long/teasers/<episode>.json out/teaser-<slug> [--private]
 * `upload` waits while another video is within 2 hours (#656), and needs the episode online.
 * A public teaser takes today's evening reel slot, so the day stays at its planned count (#988).
 */
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { basename, dirname, join, resolve } from 'node:path';
import type { LongScript } from '../long/long.ts';
import {
  checkTeaser,
  episodeId,
  SECONDS,
  TEASER_RATE,
  teaserBlock,
  teaserMetadata,
  withTeaser,
  type Teaser,
} from '../long/teaser.ts';
import { clearWaitMs, episodeDate, TEASER_CLEAR_OF, uploadTimes } from '../long/upload.ts';
import type { Photos } from '../photos.ts';
import { eveningSlot, withSlot } from '../recent.ts';
import { findUploaded } from '../youtube.ts';
import { withBed } from './bed.ts';
import { needRoom } from './disk.ts';
import { keptPhoto, voiceClips } from './long-make.ts';
import { claimSlot, releaseSlot } from './recent.ts';
import { render, stills } from './render.ts';
import { accessToken, myChannelId, recentUploads, uploadVideo } from './youtube-io.ts';

const GAP = 0.18;
const read = (f: string) => readFile(f, 'utf8');
/** long/teasers/x.json → long/x.json */
const episodeFile = (file: string) => join(dirname(dirname(resolve(file))), basename(file));

async function make(file: string, dir: string, look: boolean) {
  const [teaser, episode] = (await Promise.all([read(file), read(episodeFile(file))])).map((x) =>
    JSON.parse(x),
  ) as [Teaser, LongScript];
  const errs = checkTeaser(teaser, episode);
  if (errs.length) throw new Error(`예고 대본 오류: ${errs.join(' / ')}`);
  if (!look) await needRoom(dir);
  await mkdir(join(dir, 'img'), { recursive: true });
  const photos: Photos = {};
  // One at a time: Wikimedia blocks parallel downloads.
  for (const [i, l] of teaser.lines.entries()) {
    const p = await keptPhoto(l.image);
    const to = `img/${String(i).padStart(2, '0')}.${p.ext}`;
    await copyFile(p.file, join(dir, to));
    photos[`t${i}`] = { file: to, ...p.meta };
  }
  const lines = teaser.lines.map((l, i) => ({ key: `t${i}`, text: l.say }));
  const track = await voiceClips(lines, dir, { rate: TEASER_RATE, gap: GAP });
  const props = { teaser, ladder: episode.ladder, track, photos };
  console.log(`길이 ${track.duration.toFixed(1)}초`);
  // The real voice decides, not the estimate.
  if (track.duration > SECONDS.max) throw new Error(`${SECONDS.max}초를 넘어요. 대본을 줄여요`);
  if (look) {
    const at = [0, ...track.clips.map((c) => Math.round((c.start + c.end) * 5) / 10)];
    return console.log((await stills('Teaser', dir, at, props, dir)).join('\n'));
  }
  const out = join(dir, 'teaser.mp4');
  await render('Teaser', out, props, dir);
  await withBed(out);
  const credits = [...new Set(Object.values(photos).map((p) => p.credit))];
  await writeFile(join(dir, 'credits.json'), JSON.stringify(credits));
  await writeFile(join(dir, 'script.json'), JSON.stringify(teaser));
  console.log(out);
}

async function upload(file: string, dir: string, privacy: 'public' | 'private') {
  const notesFile = episodeFile(file).replace(/\.json$/, '.md');
  const [script, episode, notes, rendered] = await Promise.all([
    read(file),
    read(episodeFile(file)),
    read(notesFile),
    read(join(dir, 'script.json')).catch(() => null),
  ]);
  const block = teaserBlock(notes, script, rendered);
  if (block) return console.log(`예고 업로드 안 함: ${block}`);
  const meta = teaserMetadata(
    JSON.parse(script) as Teaser,
    JSON.parse(episode) as LongScript,
    episodeId(notes)!,
    JSON.parse(await read(join(dir, 'credits.json'))) as string[],
    privacy,
  );
  const token = await accessToken();
  const mine = await recentUploads(token, await myChannelId(token));
  const already = findUploaded(mine, meta.snippet.title, episodeDate(file));
  const wait = already ? 0 : clearWaitMs(uploadTimes(mine), new Date(), TEASER_CLEAR_OF);
  if (wait > 0)
    return console.log(
      `예고 업로드 안 함: 다른 영상과 2시간 넘게 떨어지도록 ${Math.ceil(wait / 60_000)}분 뒤에 올려요 (#656)`,
    );
  const send = async () => {
    // Teasers rendered before #1018 have only the voice.
    await withBed(join(dir, 'teaser.mp4'));
    return uploadVideo(token, meta, join(dir, 'teaser.mp4'));
  };
  const evening = eveningSlot(new Date());
  const id =
    already?.youtube ??
    (privacy === 'private'
      ? await send()
      : await withSlot(
          () => claimSlot(evening),
          () => releaseSlot(evening),
          send,
        ));
  if (!id)
    return console.log(
      '예고 업로드 안 함: 오늘 저녁 릴스 자리가 이미 찼어요. 하루 4편이 되지 않게 내일 올려요 (#988)',
    );
  // Logged first, so the id is known even if the note below fails.
  console.log(
    `${already ? '이미 올라가 있어요' : `올렸어요 (${privacy})`}: https://youtu.be/${id}`,
  );
  await writeFile(notesFile, withTeaser(notes, id));
}

const args = process.argv.slice(2);
const [what, file, dir] = args.filter((a) => !a.startsWith('--'));
if (!file || !dir || (what !== 'make' && what !== 'upload')) {
  console.error(
    '사용법: long:teaser make|upload long/teasers/<편>.json <outDir> [--look|--private]',
  );
  process.exit(1);
}
const run =
  what === 'make'
    ? make(file, resolve(dir), args.includes('--look'))
    : upload(file, resolve(dir), args.includes('--private') ? 'private' : 'public');
await run.catch((e: Error) => {
  console.error(e.message);
  process.exit(1);
});
