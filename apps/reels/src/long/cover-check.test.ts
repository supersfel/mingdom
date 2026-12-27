import { describe, expect, it } from 'vitest';
import { coverUrls } from './cover-check.ts';

// The sea episode carried a random middle frame as its cover for 32 hours (#885).
describe('coverUrls (#885)', () => {
  it('names the cover in use first, then the three frames YouTube offers', () => {
    expect(coverUrls('a-b_c', 7)).toEqual([
      'https://i.ytimg.com/vi/a-b_c/hqdefault.jpg?t=7',
      'https://i.ytimg.com/vi/a-b_c/hq1.jpg?t=7',
      'https://i.ytimg.com/vi/a-b_c/hq2.jpg?t=7',
      'https://i.ytimg.com/vi/a-b_c/hq3.jpg?t=7',
    ]);
  });
});
