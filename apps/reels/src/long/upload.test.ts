import { describe, expect, it } from 'vitest';
import { description, SAMPLE_LONG } from './long.ts';
import {
  clearWaitMs,
  TEASER_CLEAR_OF,
  episodeDate,
  longMetadata,
  longWaitMs,
  uploadBlock,
  previousEpisode,
  uploadTimes,
  withPrevious,
  withSources,
  withUploaded,
} from './upload.ts';

describe('uploading a long-form video (#767)', () => {
  it('is a public education video, not a Short', () => {
    const m = longMetadata(SAMPLE_LONG, '설명 <b>\n사진: A · CC BY 4.0');
    expect(m.snippet.title).toBe(SAMPLE_LONG.title);
    expect(m.snippet.description).toBe('설명 b\n사진: A · CC BY 4.0');
    expect(m.snippet.categoryId).toBe('27');
    expect(m.snippet.defaultAudioLanguage).toBe('ko');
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

describe('keeping uploads apart (#656)', () => {
  it('reads when my videos went up', () => {
    const at = '2026-12-26T00:00:00Z';
    expect(uploadTimes([{ contentDetails: { videoPublishedAt: at } }, {}, null])).toEqual([
      Date.parse(at),
    ]);
  });
  it('stays 2 hours away from the last upload and the next daily reel (#656)', () => {
    const wait = (now: string, last?: string) =>
      clearWaitMs(last ? [Date.parse(last)] : [], new Date(now)) / 60_000;
    // Noon (12:12), 15:40 and 19:00 reels leave no free time in between (#1052): after 21:00.
    expect(wait('2026-12-26T14:00:00+09:00', '2026-12-26T12:12:00+09:00')).toBe(420);
    expect(wait('2026-12-26T15:00:00+09:00', '2026-12-26T12:12:00+09:00')).toBe(360);
    // 17:30: the 19:00 reel is too close, so after 21:00.
    expect(wait('2026-12-26T17:30:00+09:00')).toBe(210);
    // The reel made at 08:00 opens at 15:40, so the morning is free until 10:00.
    expect(wait('2026-12-26T06:30:00+09:00')).toBe(0);
    expect(wait('2026-12-26T10:00:00+09:00')).toBe(0);
    expect(wait('2026-12-26T23:30:00+09:00')).toBe(0);
    // The long video planned for 19:00, then after the evening reel went up at 19:12.
    expect(wait('2026-12-27T19:01:00+09:00')).toBe(119);
    expect(wait('2026-12-27T21:05:00+09:00', '2026-12-27T19:12:00+09:00')).toBe(7);
  });

  it('lets a teaser go up in the evening slot it takes over (#1052)', () => {
    const wait = (now: string) => clearWaitMs([], new Date(now), TEASER_CLEAR_OF) / 60_000;
    // From 17:40, two hours after the reel that opens at 15:40.
    expect(wait('2026-12-26T15:00:00+09:00')).toBe(160);
    expect(wait('2026-12-26T17:40:00+09:00')).toBe(0);
    expect(wait('2026-12-26T18:50:00+09:00')).toBe(0);
  });
});

describe('one episode a day (#1084)', () => {
  const at = (x: string) => Date.parse(`2026-12-${x}:00+09:00`);
  const wait = (now: string, last?: string) =>
    longWaitMs(last ? [at(last)] : [], last ? at(last) : null, new Date(at(now))) / 60_000;

  it('keeps the hourly run from putting up a second one that night or the next morning', () => {
    expect(wait('30T23:30', '30T21:20')).toBe(21 * 60 + 30); // 21:00 the next day
    expect(wait('31T09:00', '30T21:20')).toBe(12 * 60);
  });
  it('lets the next one go up the next evening, still clear of the reels', () => {
    expect(wait('31T21:20', '30T22:40')).toBe(0);
    expect(wait('31T19:01', '30T21:20')).toBe(119);
  });
  it('asks only for the 2 hours when no episode is up yet', () => {
    expect(wait('31T09:00')).toBe(0);
  });
});

describe('a link to the previous episode (#911)', () => {
  const prev = { title: '하늘은 어디서 끝날까?', id: 'M2C_o5HWVBQ' };
  const link = 'https://youtu.be/M2C_o5HWVBQ';
  const text = '질문\n훅\n\n00:00 출발\n\n사진: A';
  it('goes right under the hook, above the chapters', () => {
    expect(withPrevious(text, prev)).toBe(
      `질문\n훅\n\n앞 편: ${prev.title} – ${link}\n\n00:00 출발\n\n사진: A`,
    );
    expect(withPrevious(text, null)).toBe(text);
  });
  it('drops its title, then itself, before the description gets too long', () => {
    const long = (bytes: number) => text + 'a'.repeat(bytes - Buffer.byteLength(text));
    const short = `앞 편: ${link}\n\n`;
    const room = 5000 - Buffer.byteLength(short);
    expect(withPrevious(long(room), prev)).toContain(`\n\n${short}00:00`);
    expect(() => longMetadata(SAMPLE_LONG, withPrevious(long(room), prev))).not.toThrow();
    expect(withPrevious(long(room + 1), prev)).toBe(long(room + 1));
  });
  it('is the public episode that went up last, whatever the file order', () => {
    const ep = (id: string) => ({ title: id, id });
    const at = new Map([
      ['sea', 1],
      ['sky', 3],
      ['cold', 2],
    ]);
    // 'gone' is private or deleted: it has no publish time.
    expect(previousEpisode([ep('gone'), ep('sky'), ep('sea'), ep('cold')], at)).toEqual(ep('sky'));
    expect(previousEpisode([ep('gone')], at)).toBeNull();
    expect(previousEpisode([], at)).toBeNull();
  });
});
