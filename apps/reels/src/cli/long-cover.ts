/**
 * Puts our cover on an uploaded long-form video, or shows what viewers see instead (#885):
 *   pnpm --filter reels long:cover long/<yyyymmdd>-<slug>.json out/long-<slug>
 * Always writes out/long-<slug>/cover-now.jpg: the cover in use, then YouTube's frames 1 to 3.
 */
import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import sharp from 'sharp';
import { coverMissing, coverUrls } from '../long/cover-check.ts';
import { episodeId } from '../long/teaser.ts';
import { accessToken, setThumbnail } from './youtube-io.ts';

const CELL = { w: 480, h: 360, gap: 10 } as const;

async function main(file: string, dir: string) {
  const id = episodeId(await readFile(file.replace(/\.json$/, '.md'), 'utf8'));
  if (!id) throw new Error('아직 안 올린 편이에요. long:upload를 먼저 해요');
  const refused = await setThumbnail(await accessToken(), id, join(dir, 'thumb.jpg')).then(
    () => null,
    (e: Error) => e.message,
  );
  const pictures = await Promise.all(
    coverUrls(id, Date.now()).map(async (url) => {
      const res = await fetch(url, { signal: AbortSignal.timeout(20_000) });
      if (!res.ok) throw new Error(coverMissing(res.status));
      return sharp(Buffer.from(await res.arrayBuffer()))
        .resize(CELL.w, CELL.h, { fit: 'contain' })
        .toBuffer();
    }),
  );
  const out = join(dir, 'cover-now.jpg');
  await sharp({
    create: {
      width: pictures.length * (CELL.w + CELL.gap),
      height: CELL.h,
      channels: 3,
      background: '#fff',
    },
  })
    .composite(pictures.map((input, i) => ({ input, left: i * (CELL.w + CELL.gap), top: 0 })))
    .jpeg()
    .toFile(out);
  console.log(
    refused
      ? `우리 표지를 못 걸었어요 (${refused}). 스튜디오에서 1~3 중 하나를 골라요: https://studio.youtube.com/video/${id}/edit`
      : '우리 표지를 걸었어요',
  );
  console.log(`지금 표지와 자동 후보 1~3: ${out}`);
}

const [file, dir] = process.argv.slice(2);
if (!file || !dir) {
  console.error('사용법: long:cover <script.json> <outDir>');
  process.exit(1);
}
await main(file, resolve(dir)).catch((e: Error) => {
  console.error(e.message);
  process.exit(1);
});
