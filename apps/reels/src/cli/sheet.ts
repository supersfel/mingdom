// Every beat of a 실화 인물 script on one picture, before anything is published (#755):
//   pnpm -s sheet stock/0002-….json out/sheet.jpg
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { Script } from '../script.ts';
import { fakeTrack } from '../track.ts';
import { findCommons } from './photos.ts';
import { page } from './render.ts';

const script = JSON.parse(await readFile(process.argv[2] ?? '', 'utf8')) as Script;
if (script.format !== 'life') console.log('실화 인물(life) 대본만 장면 모음을 만들어요');
else {
  const dir = resolve('out/sheet');
  const photos = await findCommons(script, dir);
  const out = resolve(process.argv[3] ?? 'out/sheet.jpg');
  console.log(await page('LifeSheet', out, { script, track: fakeTrack(script), photos }, dir));
}
