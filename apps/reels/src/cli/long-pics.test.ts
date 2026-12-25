import { afterEach, expect, it, vi } from 'vitest';
import { findLongPics, searchTitles } from './long-pics.ts';

const busy = {
  error: { code: 'cirrussearch-too-busy-error', info: 'Search is currently too busy.' },
};
const found = { query: { search: [{ title: 'File:A.jpg' }] } };

it('tries again when Commons is busy: that is not "no photos"', async () => {
  const replies: unknown[] = [busy, found];
  expect(await searchTitles(async () => replies.shift(), 0)).toEqual(['File:A.jpg']);
});
it('says so when it stays busy', async () => {
  await expect(searchTitles(async () => busy, 0)).rejects.toThrow('바빠요');
});
it('returns nothing when nothing matches', async () => {
  expect(await searchTitles(async () => ({ query: { search: [] } }), 0)).toEqual([]);
});

afterEach(() => vi.unstubAllGlobals());
it('asks about all found photos in one request, in search order, free ones only (#810)', async () => {
  const info = (license: string) => ({
    imageinfo: [
      {
        url: 'https://upload.wikimedia.org/a.jpg',
        width: 2000,
        height: 1000,
        extmetadata: { LicenseShortName: { value: license }, Artist: { value: '홍길동' } },
      },
    ],
  });
  const asked: URL[] = [];
  vi.stubGlobal('fetch', async (url: string) => {
    const u = new URL(url);
    asked.push(u);
    return Response.json(
      u.searchParams.get('list') === 'search'
        ? { query: { search: ['B', 'A', 'C'].map((x) => ({ title: `File:${x}.jpg` })) } }
        : {
            query: {
              pages: {
                1: { title: 'File:A.jpg', ...info('CC BY 2.0') },
                2: { title: 'File:B.jpg', ...info('CC0') },
                3: { title: 'File:C.jpg', ...info('CC BY-SA 4.0') },
              },
            },
          },
    );
  });
  const out = await findLongPics('x');
  expect(out.map((l) => l.split('  |')[0])).toEqual(['File:B.jpg', 'File:A.jpg']);
  expect(asked).toHaveLength(2);
  expect(asked[1]!.searchParams.get('titles')).toBe('File:B.jpg|File:A.jpg|File:C.jpg');
});

it('lists a category without the search server, which is often too busy (#810)', async () => {
  const asked: URL[] = [];
  vi.stubGlobal('fetch', async (url: string) => {
    asked.push(new URL(url));
    return Response.json({ query: { categorymembers: [{ title: 'File:A.jpg' }] } });
  });
  await findLongPics('Category:Mount Bromo', 20);
  const q = asked[0]!.searchParams;
  expect([q.get('list'), q.get('cmtitle'), q.get('cmlimit')]).toEqual([
    'categorymembers',
    'Category:Mount Bromo',
    '20',
  ]);
  expect(asked[1]!.searchParams.get('titles')).toBe('File:A.jpg');
});

it('does not take an error inside a 200 reply for "no photos" (#810)', async () => {
  vi.stubGlobal('fetch', async (url: string) =>
    Response.json(
      url.includes('list=search') ? found : { error: { code: 'maxlag', info: 'Waiting' } },
    ),
  );
  await expect(findLongPics('x')).rejects.toThrow('Waiting');
});
