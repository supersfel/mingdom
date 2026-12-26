import { describe, expect, it } from 'vitest';
import { description, SAMPLE_LONG } from './long.ts';
import { episodeDate, longMetadata, uploadBlock, withSources, withUploaded } from './upload.ts';

describe('uploading a long-form video (#767)', () => {
  it('is a public education video, not a Short', () => {
    const m = longMetadata(SAMPLE_LONG, '설명 <b>\n사진: A · CC BY 4.0');
    expect(m.snippet.title).toBe(SAMPLE_LONG.title);
    expect(m.snippet.description).toBe('설명 b\n사진: A · CC BY 4.0');
    expect(m.snippet.categoryId).toBe('27');
    expect(m.status.privacyStatus).toBe('public');
    expect(longMetadata(SAMPLE_LONG, '', 'private').status.privacyStatus).toBe('private');
  });
  it('refuses a too long title or description instead of cutting the photo credits', () => {
    expect(() => longMetadata({ ...SAMPLE_LONG, title: '가'.repeat(101) }, '')).toThrow(/제목/);
    expect(() => longMetadata(SAMPLE_LONG, '가'.repeat(1667))).toThrow(/설명/);
    expect(() => longMetadata(SAMPLE_LONG, '가'.repeat(1666))).not.toThrow();
  });
  it('waits for the user, and never posts an episode twice', () => {
    const s = '{"title":"a"}';
    expect(uploadBlock('# a\n- 단계: 5 점검 끝', s, '{ "title": "a" }')).toBeNull();
    expect(uploadBlock('- 단계: **사용자 확인 기다림**', s, s)).toMatch(/확인/);
    expect(uploadBlock(withUploaded('# a', 'abc_-1'), s, s)).toContain('https://youtu.be/abc_-1');
  });
  it('refuses a video made from an older script', () => {
    expect(uploadBlock('', '{"title":"b"}', '{"title":"a"}')).toMatch(/다시/);
    expect(uploadBlock('', '{"title":"b"}', null)).toMatch(/다시/);
  });
  it('needs no new render when only the sources changed: they are not in the video (#804)', () => {
    const old = '{"title":"a","sources":[]}';
    const now = '{"title":"a","sources":[{"title":"b","url":"https://b.kr"}]}';
    expect(uploadBlock('', now, old)).toBeNull();
    expect(uploadBlock('', now.replace('"a"', '"c"'), old)).toMatch(/다시/);
  });
  it('needs no new render for a new title when a cover is the first screen: the title is then not in the video (#868)', () => {
    const cover = { photo: 'File:A.jpg', at: 'left', big: ['1m'], small: 'x' };
    const s = (title: string, more = {}) => JSON.stringify({ title, sources: [], ...more });
    expect(uploadBlock('', s('b', { cover }), s('a', { cover }))).toBeNull();
    expect(uploadBlock('', s('b', { cover, hook: 'y' }), s('a', { cover }))).toMatch(/다시/);
    expect(uploadBlock('', s('b', { cover }), s('a'))).toMatch(/다시/);
    expect(uploadBlock('', s('b'), s('a'))).toMatch(/다시/);
  });
  it('puts the sources of today into the description and keeps the rest', () => {
    const src = (n: string) => ({ title: n, url: `https://${n}.kr` });
    const make = (...n: string[]) => ({ ...SAMPLE_LONG, sources: n.map(src) });
    const text = (...n: string[]) => `${description(make(...n), [0], ['사진: A'])}\n\n지도: NASA`;
    expect(withSources(text('a'), make('b$&', 'c'))).toBe(text('b$&', 'c'));
    expect(withSources(text('a'), make('a'))).toBe(text('a'));
    expect(() => withSources('목록 없는 설명', make('a'))).toThrow(/참고 자료/);
  });
  it('reads the start date from the file name', () => {
    expect(episodeDate('long/20261225-ginkgo.json')).toBe('2026-12-25T00:00:00+09:00');
    expect(() => episodeDate('long/ginkgo.json')).toThrow(/형식/);
  });
});

describe('AI scene disclosure (#780)', () => {
  it("tells YouTube when the video has AI-drawn scenes (its 'altered or synthetic' label)", () => {
    const drawn = structuredClone(SAMPLE_LONG);
    drawn.chapters[0]!.lines[0] = { say: 'x', scene: 'a farm' };
    expect(longMetadata(drawn, '').status.containsSyntheticMedia).toBe(true);
    expect(longMetadata(SAMPLE_LONG, '').status.containsSyntheticMedia).toBeUndefined();
  });
});
