import { expect, it } from 'vitest';
import { searchTitles } from './long-pics.ts';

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
