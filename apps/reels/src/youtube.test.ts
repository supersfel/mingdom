import { describe, expect, it } from 'vitest';
import {
  SUBSCRIBE_LINE,
  UPLOAD_GAP_MS,
  authUrl,
  findUploaded,
  goesPublicAt,
  readUpload,
  statsFromApi,
  uploadMetadata,
  uploadWaitMs,
  withUpload,
} from './youtube.ts';

const body = [
  '인사 안 받는 부서장\n\n여러분이라면?\n1) 계속 인사\n2) 그만\n댓글로 1 또는 2 남겨 주세요!',
  '#논쟁 #댓글토론 #오늘의이슈',
  '사진: 누군가 · CC BY 4.0',
  '<!-- reel {"format":"card","seconds":31.2} -->',
  '',
].join('\n\n');

describe('uploadMetadata (#394)', () => {
  it('uploads public by default (autopilot, #403), private on request, as a Short', () => {
    const m = uploadMetadata('인사 안 받는 부서장, 계속 인사해야 할까', body);
    expect(m.status).toEqual({ privacyStatus: 'public', selfDeclaredMadeForKids: false });
    expect(uploadMetadata('x', body, 'private').status.privacyStatus).toBe('private');
    expect(m.snippet.title).toBe('인사 안 받는 부서장, 계속 인사해야 할까 #Shorts');
    expect(m.snippet.description).toContain('댓글로 1 또는 2');
    expect(m.snippet.description).toContain('사진: 누군가');
    expect(m.snippet.description).not.toContain('<!--');
    expect(m.snippet.tags).toEqual(['논쟁', '댓글토론', '오늘의이슈']);
    expect(m.snippet.defaultLanguage).toBe('ko');
    // Left out, YouTube guessed Japanese for the two reels without a voice (#1127).
    expect(m.snippet.defaultAudioLanguage).toBe('ko');
  });

  it('asks viewers to subscribe once, under the vote and above the hashtags (#496)', () => {
    const d = uploadMetadata('x', body).snippet.description;
    expect(SUBSCRIBE_LINE).toContain('구독');
    expect(d.split(SUBSCRIBE_LINE)).toHaveLength(2);
    expect(d.indexOf('댓글로 1 또는 2')).toBeLessThan(d.indexOf(SUBSCRIBE_LINE));
    expect(d.indexOf(SUBSCRIBE_LINE)).toBeLessThan(d.indexOf('#논쟁'));
    expect(uploadMetadata('x', d).snippet.description.split(SUBSCRIBE_LINE)).toHaveLength(2);
    expect(uploadMetadata('x', '제목만').snippet.description).toBe(`제목만\n\n${SUBSCRIBE_LINE}`);
  });

  it('puts the drama at the end of the YouTube title only (#971)', () => {
    const tied = '글\n\n<!-- reel {"format":"life","seconds":50,"drama":"문무"} -->\n';
    expect(uploadMetadata('김춘추 대신 죽은 사람, 그 뒤', tied).snippet.title).toBe(
      '김춘추 대신 죽은 사람, 그 뒤 | 드라마 「문무」 실제 역사 #Shorts',
    );
    const long = uploadMetadata('가'.repeat(120), tied).snippet.title;
    expect(long.length).toBeLessThanOrEqual(100);
    expect(long).toContain('「문무」');
  });

  it('keeps the title within YouTube’s 100 characters and drops angle brackets', () => {
    const m = uploadMetadata(`${'가'.repeat(120)} <b>`, body);
    expect(m.snippet.title.length).toBeLessThanOrEqual(100);
    expect(m.snippet.title).toMatch(/#Shorts$/);
    expect(m.snippet.title).not.toMatch(/[<>]/);
  });
});

describe('upload record in the release body (#394)', () => {
  it('adds, replaces and reads the hidden upload line, before the meta line', () => {
    const once = withUpload(body, { youtube: 'abc123', at: '2026-12-10T09:00:00Z' });
    expect(readUpload(once)).toEqual({ youtube: 'abc123', at: '2026-12-10T09:00:00Z' });
    const twice = withUpload(once, { youtube: 'xyz789', at: '2026-12-10T10:00:00Z' });
    expect(twice.match(/reel-upload/g)).toHaveLength(1);
    expect(readUpload(twice)?.youtube).toBe('xyz789');
    expect(twice.indexOf('reel-upload')).toBeLessThan(twice.indexOf('<!-- reel {'));
    expect(readUpload(body)).toBeNull();
  });
});

describe('authUrl (#394)', () => {
  it('asks once for channel management (upload, publish, stats), offline, on the loopback address', () => {
    const url = new URL(authUrl('client-1', 'http://127.0.0.1:8765', 'st'));
    expect(url.origin + url.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth');
    expect(url.searchParams.get('scope')?.split(' ')).toEqual([
      'https://www.googleapis.com/auth/youtube',
      'https://www.googleapis.com/auth/yt-analytics.readonly',
      'https://www.googleapis.com/auth/yt-analytics-monetary.readonly',
      'https://www.googleapis.com/auth/youtube.force-ssl',
    ]);
    expect(url.searchParams.get('access_type')).toBe('offline');
    expect(url.searchParams.get('redirect_uri')).toBe('http://127.0.0.1:8765');
    expect(url.searchParams.get('state')).toBe('st');
  });
});

describe('statsFromApi (#403)', () => {
  it('reads views, likes and comments by video id', () => {
    const api = {
      items: [
        { id: 'a', statistics: { viewCount: '1520', likeCount: '33', commentCount: '7' } },
        { id: 'b', statistics: { viewCount: '9' } },
      ],
    };
    expect(statsFromApi(api)).toEqual({
      a: { views: 1520, likes: 33, comments: 7 },
      b: { views: 9, likes: 0, comments: 0 },
    });
    expect(statsFromApi({})).toEqual({});
  });
});

describe('seed comment (#432: start the thread so people join)', () => {
  const body = `동네 모임 나갔더니 단톡방이 300개

모임 단톡방, 어디까지 들어가야 할까?
1) 다 들어간다
2) 필요한 것만
댓글로 1 또는 2 남겨 주세요!

※ 화제가 된 상황을 바탕으로 재구성한 이야기예요. 댓글도 예시예요.

#논쟁

<!-- reel {"format":"story","seconds":38} -->
<!-- reel-upload {"youtube":"MZFiAlIUhAM","at":"2026-12-10T11:46:23.685Z"} -->
`;

  it('takes the vote block from the release body as the channel’s first comment', async () => {
    const { seedCommentText } = await import('./youtube.ts');
    expect(seedCommentText(body)).toBe(
      '모임 단톡방, 어디까지 들어가야 할까?\n1) 다 들어간다\n2) 필요한 것만\n댓글로 1 또는 2 남겨 주세요!\n\n' +
        SUBSCRIBE_LINE,
    );
  });

  it('gives null when there is no question to ask', async () => {
    const { seedCommentText } = await import('./youtube.ts');
    expect(seedCommentText('제목만\n\n<!-- reel {} -->')).toBeNull();
  });

  it('remembers a seeded video in the body so it is never commented twice', async () => {
    const { readSeeded, withSeeded } = await import('./youtube.ts');
    expect(readSeeded(body)).toBe(false);
    const next = withSeeded(body, { youtube: 'MZFiAlIUhAM', at: '2026-12-11T10:00:00Z' });
    expect(readSeeded(next)).toBe(true);
    expect(withSeeded(next, { youtube: 'MZFiAlIUhAM', at: 'x' })).toBe(next);
  });

  it('builds the commentThreads.insert body', async () => {
    const { commentThreadBody } = await import('./youtube.ts');
    expect(commentThreadBody('vid', 'hi')).toEqual({
      snippet: { videoId: 'vid', topLevelComment: { snippet: { textOriginal: 'hi' } } },
    });
  });
});

describe('uploadWaitMs (#656: back-to-back uploads get no Shorts exposure)', () => {
  const up = (at: string) => withUpload(body, { youtube: 'v', at });
  const now = new Date('2026-12-20T03:00:00Z');

  it('is 0 when nothing was uploaded yet', () => {
    expect(uploadWaitMs([body, body], now)).toBe(0);
  });

  it('is 0 once the last upload is at least the gap ago', () => {
    expect(UPLOAD_GAP_MS).toBe(2 * 3600_000);
    expect(uploadWaitMs([up('2026-12-20T01:00:00Z')], now)).toBe(0);
  });

  it('returns the time left when the newest upload is inside the gap', () => {
    const bodies = [up('2026-12-19T10:00:00Z'), up('2026-12-20T02:30:00Z'), body];
    expect(uploadWaitMs(bodies, now)).toBe(90 * 60_000);
  });

  it('ignores an unreadable upload time', () => {
    expect(uploadWaitMs([up('not a date')], now)).toBe(0);
  });

  it('lets a reel go up well before one that is booked for later (#1052)', () => {
    // Noon reel at 12:00 KST, morning reel booked for 15:40 KST.
    expect(uploadWaitMs([up('2026-12-20T06:40:00Z')], now)).toBe(0);
  });

  it('keeps the gap on both sides of a booked reel (#1052)', () => {
    expect(uploadWaitMs([up('2026-12-20T04:00:00Z')], now)).toBe(3 * 3600_000);
    // The first free time after one upload may still sit too close to the next one.
    const bodies = [up('2026-12-20T02:30:00Z'), up('2026-12-20T06:00:00Z')];
    expect(uploadWaitMs(bodies, now)).toBe(5 * 3600_000);
  });
});

describe('goesPublicAt (#1052: morning Shorts often get no exposure)', () => {
  it('books a morning reel for 15:40 the same Korean day', () => {
    expect(goesPublicAt(new Date('2026-12-30T23:11:00Z'))).toBe('2026-12-31T06:40:00.000Z');
    expect(goesPublicAt(new Date('2026-12-31T01:59:00Z'))).toBe('2026-12-31T06:40:00.000Z');
  });

  it('leaves the noon and evening reels alone', () => {
    expect(goesPublicAt(new Date('2026-12-31T02:00:00Z'))).toBeNull();
    expect(goesPublicAt(new Date('2026-12-31T10:11:00Z'))).toBeNull();
  });

  it('uploads a booked reel as private with its public time', () => {
    const at = '2026-12-31T06:40:00.000Z';
    expect(uploadMetadata('x', body, 'public', at).status).toEqual({
      privacyStatus: 'private',
      publishAt: at,
      selfDeclaredMadeForKids: false,
    });
    // A reel held back on purpose stays private: it never opens by itself.
    expect(uploadMetadata('x', body, 'private', at).status).not.toHaveProperty('publishAt');
  });
});

// The upload went through but its record did not: never post the same Short twice (#735).
describe('findUploaded', () => {
  const item = (id: string, title: string, at: string) => ({
    snippet: { title, resourceId: { videoId: id } },
    contentDetails: { videoPublishedAt: at },
  });
  const since = '2026-12-22T03:14:02Z';

  it('finds the video with this title posted after the reel was made', () => {
    const items = [
      item('new', '다른 제목 #Shorts', '2026-12-22T05:00:00Z'),
      item('mine', ' 치킨  안 사줬더니 #Shorts', '2026-12-22T03:20:00Z'),
    ];
    expect(findUploaded(items, '치킨 안 사줬더니 #Shorts', since)).toEqual({
      youtube: 'mine',
      at: '2026-12-22T03:20:00Z',
    });
  });

  it('ignores an older video that only shares the title', () => {
    const items = [item('old', '치킨 #Shorts', '2026-12-01T00:00:00Z')];
    expect(findUploaded(items, '치킨 #Shorts', since)).toBeNull();
  });

  it('finds a booked reel that is not public yet (#1052)', () => {
    const booked = {
      snippet: {
        title: '치킨 #Shorts',
        resourceId: { videoId: 'soon' },
        publishedAt: '2026-12-22T03:20:00Z',
      },
      contentDetails: {},
    };
    expect(findUploaded([booked], '치킨 #Shorts', since)).toEqual({
      youtube: 'soon',
      at: '2026-12-22T03:20:00Z',
    });
  });

  it('is null for an empty channel or odd items', () => {
    expect(findUploaded([], '치킨', since)).toBeNull();
    expect(findUploaded([null, {}, { snippet: { title: '치킨' } }], '치킨', since)).toBeNull();
  });
});
