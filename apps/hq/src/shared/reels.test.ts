import { describe, expect, it } from 'vitest';
import { formatLabel, isToday, toReel, type RawRelease } from './reels.ts';

const body = `출근길 지하철 백팩, 앞으로 메야 할까

여러분은 어떻게 메요?
1) 앞으로 메기
2) 손에 들기
댓글로 1 또는 2 남겨 주세요!

#논쟁 #댓글토론 #오늘의이슈

사진: Annie Mole · CC BY
사진: Kaeru · CC BY

<!-- reel {"format":"card","seconds":27.5} -->
`;

const release = (over: Partial<RawRelease> = {}): RawRelease => ({
  tag_name: 'reels/20261207-0930-card',
  name: '출근길 지하철 백팩, 앞으로 메야 할까',
  body,
  created_at: '2026-12-07T00:31:00Z',
  html_url: 'https://github.com/supersfel/mingdom/releases/tag/reels/20261207-0930-card',
  assets: [
    { name: 'reel.mp4', browser_download_url: 'https://github.com/x/reel.mp4', size: 9_000_000 },
    { name: 'thumb.jpg', browser_download_url: 'https://github.com/x/thumb.jpg', size: 40_000 },
  ],
  ...over,
});

describe('toReel', () => {
  it('reads a reels release into what the 릴스 tab shows', () => {
    expect(toReel(release())).toEqual({
      tag: 'reels/20261207-0930-card',
      title: '출근길 지하철 백팩, 앞으로 메야 할까',
      format: 'card',
      seconds: 27.5,
      caption: body.split('\n\n사진:')[0]!.trim(),
      credits: ['사진: Annie Mole · CC BY', '사진: Kaeru · CC BY'],
      createdAt: '2026-12-07T00:31:00Z',
      video: 'https://github.com/x/reel.mp4',
      thumb: 'https://github.com/x/thumb.jpg',
      page: 'https://github.com/supersfel/mingdom/releases/tag/reels/20261207-0930-card',
      sizeMb: 9,
    });
  });

  it('skips other releases and ones without a video', () => {
    expect(toReel(release({ tag_name: 'v1.0.0' }))).toBeNull();
    expect(toReel(release({ assets: [] }))).toBeNull();
  });

  it('still shows a reel whose meta comment is missing', () => {
    const r = toReel(release({ body: '제목만', tag_name: 'reels/20261207-0930-top3' }));
    expect(r?.format).toBe('top3');
    expect(r?.seconds).toBeNull();
  });
});

describe('formatLabel', () => {
  it('names each format the way the app says it', () => {
    expect(formatLabel('card')).toBe('이슈 정리');
    expect(formatLabel('story')).toBe('썰');
    expect(formatLabel('top3')).toBe('TOP3');
    expect(formatLabel('???')).toBe('릴스');
  });
});

describe('isToday', () => {
  it('uses the Korean calendar day', () => {
    const now = new Date('2026-12-07T14:00:00Z'); // 23:00 KST
    expect(isToday('2026-12-06T15:30:00Z', now)).toBe(true); // 00:30 KST same day
    expect(isToday('2026-12-06T14:30:00Z', now)).toBe(false); // 23:30 KST day before
  });
});
