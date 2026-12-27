/**
 * Holds what YouTube heard (automatic captions) against the script of an uploaded long video, so
 * a misread word is found without anyone listening (#926). Read-only, 250 quota units a video.
 *   pnpm --filter reels long:heard [long/<episode>.json]     (default: the newest one online)
 */
import { readdir, readFile } from 'node:fs/promises';
import { basename } from 'node:path';
import { compareHeard, parseSrt } from '../long/heard.ts';
import { linesOf, stamp, type LongScript } from '../long/long.ts';
import { episodeLinks } from '../long/stats.ts';
import { accessToken, autoCaptions } from './youtube-io.ts';

const DIR = new URL('../../long/', import.meta.url);
/** Below this the captions belong to another script, or the voice broke off. */
const ENOUGH = 0.9;

const wanted = process.argv[2] ? basename(process.argv[2], '.json') : null;
const names = wanted
  ? [wanted]
  : (await readdir(DIR))
      .filter((f) => /^\d{8}-.*\.md$/.test(f))
      .map((f) => f.replace(/\.md$/, ''))
      .sort();
const online = (
  await Promise.all(
    names.map(async (name) => ({
      name,
      id: episodeLinks(await readFile(new URL(`${name}.md`, DIR), 'utf8'))?.long,
    })),
  )
).filter((e) => e.id);
const episode = online.at(-1);
if (!episode?.id) throw new Error('올린 롱폼이 없어요 (.md 첫 줄의 "업로드:" 주소를 봐요)');

const srt = await autoCaptions(await accessToken(), episode.id);
if (srt === null) {
  console.log(`${episode.name}: 유튜브가 아직 자막을 만들지 않았어요. 몇 시간 뒤에 다시 봐요`);
} else {
  const script = JSON.parse(
    await readFile(new URL(`${episode.name}.json`, DIR), 'utf8'),
  ) as LongScript;
  const { share, spots } = compareHeard(
    linesOf(script).map((l) => l.text),
    parseSrt(srt),
  );
  console.log(`${episode.name}: 대본과 ${(share * 100).toFixed(1)}% 같게 들려요`);
  if (share < ENOUGH) console.log('⚠ 90%보다 낮아요. 다른 대본이거나 음성이 끊겼을 수 있어요');
  console.log(`소리가 다르게 들린 곳 ${spots.length}곳 (자막이 잘못 들은 것도 섞여요)`);
  for (const s of spots) console.log(`- ${stamp(s.at)} ${s.around} → "${s.heard}"`);
}
