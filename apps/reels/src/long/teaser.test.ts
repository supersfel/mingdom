import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { contrast } from '../theme.ts';
import type { LongScript } from './long.ts';
import {
  backdrop,
  checkTeaser,
  countUp,
  episodeId,
  GOLD,
  teaserBlock,
  teaserMetadata,
  teaserWaitMs,
  uploadTimes,
  withTeaser,
  type Teaser,
} from './teaser.ts';

const read = <T>(f: string) =>
  JSON.parse(readFileSync(new URL(`../../long/${f}`, import.meta.url), 'utf8')) as T;
const names = readdirSync(new URL('../../long/teasers/', import.meta.url));
const episode = read<LongScript>('20261226-sea.json');
const teaser = read<Teaser>('teasers/20261226-sea.json');
const with0 = (x: Partial<Teaser['lines'][number]>): Teaser => ({
  ...teaser,
  lines: teaser.lines.map((l, i) => (i === 1 ? { ...l, ...x } : l)),
});

describe('a Short that leads to the long video (#833)', () => {
  it.each(names)('%s passes its check', (f) => {
    expect(checkTeaser(read<Teaser>(`teasers/${f}`), read<LongScript>(f))).toEqual([]);
  });
  it('uses only pictures the episode already checked', () => {
    expect(checkTeaser(with0({ image: 'File:Other.jpg' }), episode).join()).toMatch(/롱폼에 없는/);
  });
  it('keeps steps real and never going back', () => {
    expect(checkTeaser(with0({ step: 99 }), episode).join()).toMatch(/없는 단계/);
    expect(checkTeaser(with0({ step: 7 }), episode).join()).toMatch(/뒤로/);
  });
  it('stays the length of a Short that people finish', () => {
    const cut = { ...teaser, lines: teaser.lines.slice(0, 3) };
    expect(checkTeaser(cut, episode).join()).toMatch(/길이/);
    const twice = { ...teaser, lines: [...teaser.lines, ...teaser.lines.map((l) => ({ ...l }))] };
    expect(checkTeaser(twice, episode).join()).toMatch(/길이/);
  });
  it('frames a part of the picture only in ways the renderer knows', () => {
    expect(checkTeaser(with0({ zoom: 1.8, at: '80% 60%' }), episode)).toEqual([]);
    expect(checkTeaser(with0({ zoom: 9 }), episode).join()).toMatch(/zoom/);
    expect(checkTeaser(with0({ at: 'right' }), episode).join()).toMatch(/at은/);
  });
  it('marks words that are really in the headline', () => {
    const t = { ...teaser, head: { text: '바다', mark: '하늘' } };
    expect(checkTeaser(t, episode).join()).toMatch(/강조/);
  });
});

describe('the colour behind the headline and the captions', () => {
  it.each(names)('%s stays readable at every step', (f) => {
    const { ladder } = read<LongScript>(f);
    for (let shade = 0; shade <= 1; shade += 0.05)
      for (const c of backdrop(ladder?.colors, shade))
        for (const ink of ['#ffffff', GOLD])
          expect(contrast(ink, c), `${ink} on ${c}`).toBeGreaterThanOrEqual(4.5);
  });
  it('is still brighter low in the sky than in space', () => {
    const { ladder } = read<LongScript>('20261226-sky.json');
    const [low, space] = [0.12, 1].map((shade) => backdrop(ladder?.colors, shade)[0]);
    expect(contrast(low!, space!)).toBeGreaterThan(2);
  });
});

describe('the depth counter', () => {
  it('runs between two numbers and lands on the exact words', () => {
    expect(countUp('1,000m', '2,000m', 0)).toBe('1,000m');
    expect(countUp('1,000m', '2,000m', 0.5)).toBe('1,500m');
    expect(countUp('1,000m', '2,000m', 1)).toBe('2,000m');
  });
  it('counts below zero too, without a "-0" on the way', () => {
    expect(countUp('-40℃', '-60℃', 0.5)).toBe('-50℃');
    expect(countUp('36.5℃', '-40℃', 0.48)).toBe('0℃');
  });
  it('just switches when the units differ or there is no number', () => {
    expect(countUp('340m', '2km', 0.5)).toBe('2km');
    expect(countUp('바닥', '2km', 0.5)).toBe('2km');
  });
});

describe('uploading it', () => {
  it('puts the long video first in the description and keeps the photo credits', () => {
    const m = teaserMetadata(teaser, episode, 'abc_-1', ['A · CC BY 4.0']);
    expect(m.snippet.title).toBe(`${teaser.title} #Shorts`);
    expect(m.snippet.description.split('\n')[0]).toContain('https://youtu.be/abc_-1');
    expect(m.snippet.description).toContain('A · CC BY 4.0');
    // Photo credits already start with '사진: '; the first teaser went up saying it twice.
    const two = teaserMetadata(teaser, episode, 'abc', ['사진: A · CC0', '사진: B · CC0']);
    expect(two.snippet.description).toContain('\n사진: A · CC0 / B · CC0\n');
    expect(m.status.privacyStatus).toBe('public');
  });
  it('needs the episode online, goes up once, and matches the rendered script', () => {
    const up = '업로드: https://youtu.be/abc_-1\n\n# 바다';
    expect(episodeId(up)).toBe('abc_-1');
    expect(teaserBlock('# 바다', '{}', '{}')).toMatch(/롱폼을 먼저/);
    expect(teaserBlock(up, '{}', '{ }')).toBeNull();
    expect(teaserBlock(up, '{"a":1}', '{}')).toMatch(/다시/);
    expect(teaserBlock(up, '{}', null)).toMatch(/다시/);
    const done = withTeaser(up, 'xyz');
    expect(episodeId(done)).toBe('abc_-1');
    expect(teaserBlock(done, '{}', '{}')).toContain('https://youtu.be/xyz');
  });
  it('reads when my videos went up', () => {
    const at = '2026-12-26T00:00:00Z';
    expect(uploadTimes([{ contentDetails: { videoPublishedAt: at } }, {}, null])).toEqual([
      Date.parse(at),
    ]);
  });
  it('stays 2 hours away from the last upload and the next daily reel (#656)', () => {
    const wait = (now: string, last?: string) =>
      teaserWaitMs(last ? [Date.parse(last)] : [], new Date(now)) / 60_000;
    // 12:12 reel: 14:12 is the first free minute.
    expect(wait('2026-12-26T14:00:00+09:00', '2026-12-26T12:12:00+09:00')).toBe(12);
    expect(wait('2026-12-26T15:00:00+09:00', '2026-12-26T12:12:00+09:00')).toBe(0);
    // 17:30: the 19:00 reel is too close, so after 21:00.
    expect(wait('2026-12-26T17:30:00+09:00')).toBe(210);
    // 06:30: 08:00 and then 12:00 (free at 10:00, exactly 2 hours before noon).
    expect(wait('2026-12-26T06:30:00+09:00')).toBe(210);
    expect(wait('2026-12-26T23:30:00+09:00')).toBe(0);
  });
});
