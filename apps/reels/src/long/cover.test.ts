import { describe, expect, it } from 'vitest';
import { coverClash, coverError, type LongCover } from './cover.ts';
import { checkLong, type LongScript } from './long.ts';

const cover: LongCover = {
  map: { kind: 'region', areas: ['CHL'] },
  at: 'left',
  big: ['길이 4,300km', '폭 175km'],
  small: '왜 이렇게 길쭉할까?',
};
const script = (c: unknown): LongScript => ({
  title: '제목',
  hook: '첫 문장',
  chapters: [],
  sources: [],
  cover: c as LongCover,
});

describe('the opening map (#800)', () => {
  it('takes a region map with one or two big lines beside it', () => {
    expect(coverError(cover)).toBeNull();
  });
  it('rejects a map that cannot be drawn, a wrong side and missing, many or long lines', () => {
    expect(coverError({ ...cover, map: { kind: 'region' } })).toMatch(/지도/);
    expect(coverError({ ...cover, map: { kind: 'number', value: '1', label: 'a' } })).toMatch(
      /지도/,
    );
    expect(coverError({ ...cover, at: 'middle' })).toMatch(/at/);
    expect(coverError({ ...cover, big: [] })).toMatch(/big/);
    expect(coverError({ ...cover, big: ['a', 'b', 'c'] })).toMatch(/big/);
    expect(coverError({ ...cover, big: ['가'.repeat(13)] })).toMatch(/big/);
    expect(coverError({ ...cover, small: '가'.repeat(21) })).toMatch(/small/);
    expect(coverError(null)).toMatch(/지도/);
  });
  it('gives two big lines at the top one row, so together they must fit it', () => {
    const top = { ...cover, at: 'top' };
    expect(coverError({ ...top, big: ['한반도 7배 땅', '350만 명'] })).toBeNull();
    expect(coverError({ ...top, big: ['가'.repeat(8), '가'.repeat(8)] })).toMatch(/big/);
  });
  it('is checked with the rest of the script, and may be left out', () => {
    expect(checkLong(script({ ...cover, at: 'x' })).join()).toMatch(/첫 화면/);
    expect(checkLong(script(undefined)).join()).not.toMatch(/첫 화면/);
  });
});

describe('coverClash: the country stays clear of the words', () => {
  const box = (x1: number, y1: number, x2: number, y2: number) =>
    `M${x1} ${y1}L${x2} ${y1}L${x2} ${y2}L${x1} ${y2}Z`;
  it('passes a country on the other side', () => {
    expect(coverClash([box(1100, 60, 1400, 850)], 'left')).toBeNull();
    expect(coverClash([box(300, 60, 700, 850)], 'right')).toBeNull();
    expect(coverClash([box(300, 460, 1600, 850)], 'top')).toBeNull();
  });
  it('names the words or the subtitles when they would cover it', () => {
    expect(coverClash([box(700, 60, 1400, 850)], 'left')).toMatch(/글자/);
    expect(coverClash([box(700, 60, 1400, 850)], 'right')).toMatch(/글자/);
    expect(coverClash([box(300, 200, 1600, 850)], 'top')).toMatch(/글자/);
    expect(coverClash([box(1100, 60, 1400, 1000)], 'left')).toMatch(/자막/);
  });
});

describe('a photo cover (#821)', () => {
  const photo = 'File:Deep sea.jpg';
  const words = { at: 'left', big: ['10,935m', '바다의 끝'], small: '있어선 안 될 것이 있었다' };

  it('takes one Commons photo instead of a map', () => {
    expect(coverError({ photo, ...words })).toBeNull();
    expect(coverError({ photo: 'deep.jpg', ...words })).toMatch(/File:/);
  });

  it('takes a map or a photo, not both and not neither', () => {
    expect(coverError(words)).toMatch(/지도|사진/);
    expect(coverError({ photo, map: { kind: 'region', areas: ['CHL'] }, ...words })).toMatch(
      /하나/,
    );
  });

  it('still keeps the words inside their place', () => {
    expect(
      coverError({ photo, ...words, small: '거기 있어서는 절대로 안 될 물건이 있었다' }),
    ).toMatch(/길어요/);
  });
});
