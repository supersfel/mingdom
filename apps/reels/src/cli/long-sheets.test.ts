import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { expect, it } from 'vitest';
import { checkTimes, PER_SHEET, sheets } from './long-sheets.ts';

const still = (color: string) =>
  sharp({ create: { width: 960, height: 540, channels: 3, background: color } })
    .png()
    .toBuffer();

it('완성 영상은 첫 1분을 촘촘히, 그 뒤는 듬성듬성 본다', () => {
  const at = checkTimes(100);
  expect(at.slice(0, 3)).toEqual([0.5, 3, 5.5]);
  expect(at.filter((t) => t < 60)).toHaveLength(24);
  expect(at.filter((t) => t >= 60)).toEqual([60, 68, 76, 84, 92, 99]);
});

it('짧은 영상도 끝을 넘지 않는다', () => {
  expect(checkTimes(4)).toEqual([0.5, 3]);
});

it('장면을 순서대로 여러 장의 시트에 나눠 담는다', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'sheets-'));
  const red = join(dir, 'a.png');
  await writeFile(red, await still('#f00'));
  const pics = Array.from({ length: PER_SHEET + 1 }, (_, i) => ({ image: red, label: `${i}` }));
  const files = await sheets(pics, join(dir, 'shots'));
  expect(files).toEqual([join(dir, 'shots-1.jpg'), join(dir, 'shots-2.jpg')]);
  const [first, last] = await Promise.all(files.map((f) => sharp(f).metadata()));
  expect(first!.width).toBe(last!.width);
  // One picture left over: a single row.
  expect(last!.height).toBeLessThan(first!.height!);
  const { data } = await sharp(files[1]!)
    .extract({ left: 150, top: 100, width: 1, height: 1 })
    .raw()
    .toBuffer({ resolveWithObject: true });
  expect(data[0]).toBeGreaterThan(200);
});

it('사진이 없으면 시트도 없다', async () => {
  expect(await sheets([], 'x')).toEqual([]);
});
