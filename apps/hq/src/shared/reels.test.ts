import { describe, expect, it } from 'vitest';
import {
  checkRequest,
  formatLabel,
  isReelTag,
  totalViews,
  viewsLabel,
  isToday,
  postText,
  videoPath,
  requestIssue,
  toReel,
  toRequest,
  withSent,
  type RawRelease,
} from './reels.ts';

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
    expect(formatLabel('toon')).toBe('만화 썰');
    expect(formatLabel('sim')).toBe('숫자 시뮬레이션');
    expect(formatLabel('???')).toBe('릴스');
    expect(formatLabel('constructor')).toBe('릴스');
  });
});

describe('isToday', () => {
  it('uses the Korean calendar day', () => {
    const now = new Date('2026-12-07T14:00:00Z'); // 23:00 KST
    expect(isToday('2026-12-06T15:30:00Z', now)).toBe(true); // 00:30 KST same day
    expect(isToday('2026-12-06T14:30:00Z', now)).toBe(false); // 23:30 KST day before
  });
});

describe('reel requests', () => {
  it('accepts an empty topic (= pick from today) and a known format', () => {
    expect(checkRequest({ topic: '  ', format: 'auto' })).toEqual({ topic: '', format: 'auto' });
    expect(checkRequest({ topic: '탕수육 부먹 찍먹', format: 'card' })).toEqual({
      topic: '탕수육 부먹 찍먹',
      format: 'card',
    });
  });

  it('rejects odd input', () => {
    expect(checkRequest({ topic: 'x'.repeat(61), format: 'auto' })).toBeNull();
    expect(checkRequest({ topic: 'a', format: 'movie' })).toBeNull();
    expect(checkRequest('nope')).toBeNull();
  });

  it('becomes a labelled issue the PC picks up, and reads back', () => {
    const issue = requestIssue({ topic: '탕수육 부먹 찍먹', format: 'auto' });
    expect(issue.title).toBe('릴스 요청: 탕수육 부먹 찍먹');
    expect(issue.labels).toEqual(['reels:request']);
    const back = toRequest({
      number: 300,
      title: issue.title,
      body: issue.body,
      created_at: '2026-12-07T01:00:00Z',
      labels: [{ name: 'reels:request' }, { name: 'reels:making' }],
    });
    expect(back).toEqual({
      number: 300,
      topic: '탕수육 부먹 찍먹',
      format: 'auto',
      createdAt: '2026-12-07T01:00:00Z',
      making: true,
    });
  });

  it('shows a just-sent request right away, until GitHub lists it (or a few minutes pass)', () => {
    const now = new Date('2026-12-07T01:05:00Z');
    const listed = {
      number: 300,
      topic: 'a',
      format: 'auto' as const,
      createdAt: '2026-12-07T01:00:00Z',
      making: true,
    };
    const sent = (number: number, createdAt: string) => ({
      number,
      topic: 'b',
      format: 'card' as const,
      createdAt,
      making: false,
    });
    expect(
      withSent(
        [listed],
        [
          sent(300, '2026-12-07T01:00:00Z'),
          sent(301, '2026-12-07T01:04:00Z'),
          sent(302, '2026-12-07T00:50:00Z'),
        ],
        now,
      ).map((r) => [r.number, r.making]),
    ).toEqual([
      [301, false],
      [300, true],
    ]);
  });

  it('survives a topic that looks like the end of the hidden comment', () => {
    const issue = requestIssue({ topic: '괄호} --> 이상한 주제', format: 'auto' });
    const back = toRequest({
      number: 1,
      title: issue.title,
      body: issue.body,
      created_at: '2026-12-07T01:00:00Z',
      labels: [],
    });
    expect(back?.topic).toBe('괄호} --> 이상한 주제');
  });

  it('names an empty topic as today’s pick', () => {
    expect(requestIssue({ topic: '', format: 'top3' }).title).toBe(
      '릴스 요청: 오늘 화제에서 (TOP3)',
    );
  });
});

describe('posting a reel (#319)', () => {
  const reel = toReel(release())!;

  it('counts the いらすとや line as a credit, not part of the caption', () => {
    const r = toReel(
      release({ body: body.replace('사진: Kaeru · CC BY', '일러스트: いらすとや') }),
    )!;
    expect(r.credits).toEqual(['사진: Annie Mole · CC BY', '일러스트: いらすとや']);
    expect(r.caption).not.toMatch(/いらすとや/);
  });

  it('gives YouTube one short title line with #shorts', () => {
    const t = postText(reel, 'youtube');
    expect(t).not.toMatch(/\n/);
    expect(t.length).toBeLessThanOrEqual(100);
    expect(t).toMatch(/^출근길 지하철 백팩/);
    expect(t).toMatch(/#shorts/);
    const long = postText({ ...reel, title: '가'.repeat(120) }, 'youtube');
    expect(long.length).toBeLessThanOrEqual(100);
    expect(long).toMatch(/#shorts$/);
  });

  it('gives Instagram and TikTok the whole caption, credits and their own tags', () => {
    const ig = postText(reel, 'instagram');
    expect(ig).toMatch(/댓글로 1 또는 2/);
    expect(ig).toMatch(/사진: Annie Mole · CC BY/);
    expect(ig).toMatch(/#릴스/);
    const tt = postText(reel, 'tiktok');
    expect(tt).toMatch(/사진: Kaeru · CC BY/);
    expect(tt).toMatch(/#틱톡/);
    expect(tt).not.toMatch(/#릴스/);
  });

  it('never copies the hidden record lines into a post (#729)', () => {
    const r = toReel(
      release({
        body: `${body}
<!-- reel-stats {"youtube":145,"at":"2026-12-22"} -->
<!-- reel-upload {"youtube":"ChyUeyhaSOc","at":"2026-12-22T10:12:45.742Z"} -->

<!-- reel-comment {"youtube":"ChyUeyhaSOc","at":"2026-12-22T10:12:48.446Z"} -->
<!-- reel-later {"some":"new line"} -->
`,
      }),
    )!;
    expect(r.caption).toBe(toReel(release())!.caption);
    for (const app of ['instagram', 'tiktok'] as const)
      expect(postText(r, app)).not.toMatch(/<!--|reel-/);
    // …while hq still reads them.
    expect(r.youtube).toBe('ChyUeyhaSOc');
    expect(r.stats?.youtube).toBe(145);
    expect(r.format).toBe('card');
  });

  it('serves a reel video only for a real reels tag', () => {
    expect(isReelTag('reels/20261208-1606-story')).toBe(true);
    expect(isReelTag('reels/../../x')).toBe(false);
    expect(isReelTag('v1.0.0')).toBe(false);
    expect(videoPath('reels/20261208-1606-story')).toBe(
      '/api/reels/video?tag=reels%2F20261208-1606-story',
    );
  });
});

describe('view counts (#321)', () => {
  it('reads the stats line into the reel and adds them up', () => {
    const b = body.replace(
      '<!-- reel',
      '<!-- reel-stats {"youtube":12000,"instagram":800,"at":"2026-12-09"} -->\n<!-- reel',
    );
    const r = toReel(release({ body: b }))!;
    expect(r.stats).toEqual({ youtube: 12000, instagram: 800, at: '2026-12-09' });
    expect(totalViews(r)).toBe(12800);
    expect(r.caption).not.toMatch(/reel-stats/);
  });
  it('has no stats until someone records them, and says big numbers the Korean way', () => {
    expect(toReel(release())!.stats).toBeUndefined();
    expect(viewsLabel(950)).toBe('950');
    expect(viewsLabel(12800)).toBe('1.3만');
    expect(viewsLabel(1_250_000)).toBe('125만');
  });
});

describe('toReel publish time and YouTube link (#321)', () => {
  it('dates a reel by when it was published, not when its commit was made (#360)', () => {
    const r = toReel(
      release({ created_at: '2026-12-08T10:35:17Z', published_at: '2026-12-09T09:10:34Z' }),
    );
    expect(r?.createdAt).toBe('2026-12-09T09:10:34Z');
  });

  it('reads the YouTube video id from the upload line', () => {
    const r = toReel(
      release({
        body: `${body}\n<!-- reel-upload {"youtube":"MZFiAlIUhAM","at":"2026-12-10T11:46:23Z"} -->\n`,
      }),
    );
    expect(r?.youtube).toBe('MZFiAlIUhAM');
    expect(toReel(release())?.youtube).toBeUndefined();
  });

  it('ignores an odd video id', () => {
    const r = toReel(
      release({ body: `${body}\n<!-- reel-upload {"youtube":"x\\"><script>","at":"a"} -->\n` }),
    );
    expect(r?.youtube).toBeUndefined();
  });
});
