import { describe, expect, it } from 'vitest';
import { authUrl, readUpload, statsFromApi, uploadMetadata, withUpload } from './youtube.ts';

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
