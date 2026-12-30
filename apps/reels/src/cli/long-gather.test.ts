import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { afterEach, expect, it, vi } from 'vitest';
import { findCategories, gather, numbersOf, sheet } from './long-gather.ts';

afterEach(() => vi.unstubAllGlobals());

const page = (title: string, license: string) => ({
  title,
  imageinfo: [
    {
      url: 'https://upload.wikimedia.org/a.jpg',
      width: 2000,
      height: 1000,
      extmetadata: {
        LicenseShortName: { value: license },
        Artist: { value: '홍길동' },
        ImageDescription: { value: '<b>Frost</b> on a\n window' },
      },
    },
  ],
});

/** Answers each request with the next reply and keeps what was asked. */
function commons(...replies: unknown[]): URL[] {
  const asked: URL[] = [];
  vi.stubGlobal('fetch', async (url: string) => {
    asked.push(new URL(url));
    return Response.json(replies.shift());
  });
  return asked;
}

it('finds the real category names by prefix, with how many files each has', async () => {
  const asked = commons({
    query: {
      allcategories: [
        { '*': 'Frost', files: 578 },
        { '*': 'Frost (crater)', files: 0 },
      ],
    },
  });
  expect(await findCategories('Frost')).toEqual([{ name: 'Frost', files: 578 }]);
  expect(asked[0]!.searchParams.get('acprefix')).toBe('Frost');
});

it('says why when Commons is busy instead of finding nothing', async () => {
  commons({ error: { info: 'Waiting for a server' } });
  await expect(findCategories('Frost')).rejects.toThrow('Waiting for a server');
});

it('numbers the free photos of several categories, each photo once', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'gather-'));
  commons(
    {
      query: { pages: { 1: page('File:A.jpg', 'CC0'), 2: page('File:B.jpg', 'CC BY-SA 4.0') } },
    },
    { query: { pages: { 1: page('File:A.jpg', 'CC0'), 3: page('File:C.jpg', 'CC BY 4.0') } } },
  );
  const said = await gather(['Frost', 'Ice'], dir);
  expect(said.map((s) => [s.category, s.seen, s.added.length])).toEqual([
    ['Frost', 2, 1],
    ['Ice', 2, 1],
  ]);
  const kept = JSON.parse(await readFile(join(dir, 'pics.json'), 'utf8'));
  expect(kept.pics.map((p: { title: string }) => p.title)).toEqual(['File:A.jpg', 'File:C.jpg']);
  expect(kept.pics[0]).toMatchObject({
    category: 'Frost',
    about: 'Frost on a window',
    width: 2000,
  });
});

it('goes on from the last run: numbers stay, a gathered category is not asked again', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'gather-'));
  commons({ query: { pages: { 1: page('File:A.jpg', 'CC0') } } });
  await gather(['Frost'], dir);
  const asked = commons({ query: { pages: { 1: page('File:D.jpg', 'CC0') } } });
  const said = await gather(['Frost', 'Ice'], dir);
  expect(asked).toHaveLength(1);
  expect(said.at(-1)!.added.map((p) => p.n)).toEqual([1]);
});

it('keeps what it has when a later category fails, and says which', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'gather-'));
  commons({ query: { pages: { 1: page('File:A.jpg', 'CC0') } } }, { error: { info: 'busy' } });
  const said = await gather(['Frost', 'Ice'], dir);
  expect(said[1]!.error).toContain('busy');
  expect(JSON.parse(await readFile(join(dir, 'pics.json'), 'utf8')).done).toEqual(['Frost']);
});

it('makes the sheet without a picture that never arrives, and says which (#875)', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'gather-'));
  const pages = { 1: page('File:A.jpg', 'CC0'), 2: page('File:B.jpg', 'CC0') };
  commons({ query: { pages } });
  await gather(['Frost'], dir);
  const thumb = (title: string) => ({
    title,
    imageinfo: [{ thumburl: `https://upload.wikimedia.org/${title.slice(5)}` }],
  });
  const png = await sharp({ create: { width: 40, height: 20, channels: 3, background: '#fff' } })
    .png()
    .toBuffer();
  vi.stubGlobal('fetch', async (url: string | URL) => {
    if (String(url).endsWith('/B.jpg')) throw new DOMException('late', 'TimeoutError');
    if (String(url).endsWith('/A.jpg')) return new Response(new Uint8Array(png));
    return Response.json({ query: { pages: { 1: thumb('File:A.jpg'), 2: thumb('File:B.jpg') } } });
  });
  const made = await sheet(dir, [0, 1]);
  expect(made.missing).toEqual([1]);
  expect((await sharp(made.file).metadata()).width).toBeGreaterThan(300);
});

it('reads number lists and ranges', () => {
  expect(numbersOf(['3', '7-9', '3'], 20)).toEqual([3, 7, 8, 9]);
  expect(numbersOf(['18-25'], 20)).toEqual([18, 19]);
  expect(() => numbersOf(['x'], 20)).toThrow('번호');
});

it('takes a name with "Category:" in front, the way long:pics writes it (#1070)', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'gather-'));
  const asked = commons({ query: { pages: { 1: page('File:A.jpg', 'CC0') } } });
  const said = await gather(['Category:Frost', 'Frost'], dir);
  expect(asked.map((u) => u.searchParams.get('gcmtitle'))).toEqual(['Category:Frost']);
  expect(said.map((s) => [s.category, s.added.length])).toEqual([['Frost', 1]]);
});
