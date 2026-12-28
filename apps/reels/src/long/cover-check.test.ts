import { describe, expect, it } from 'vitest';
import { coverMissing, coverUrls } from './cover-check.ts';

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

// The Kim Sisters episode had no cover pictures at all ten minutes after its upload (#954).
describe('coverMissing (#954)', () => {
  it('says YouTube is still making the pictures on a 404', () => {
    expect(coverMissing(404)).toContain('아직 만드는 중');
  });
  it('keeps the status for any other failure', () => {
    expect(coverMissing(503)).toBe('표지 그림을 못 받았어요: 503');
  });
});
