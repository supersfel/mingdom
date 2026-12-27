import { describe, expect, it } from 'vitest';
import { PACE_FLOOR, paceNote, spokenSyllables } from './pace.ts';

describe('spokenSyllables (#887)', () => {
  it('counts Hangul only, not spaces or marks', () => {
    expect(spokenSyllables('달이, 멈춥니다!')).toBe(6);
  });
  it('counts numbers the way they are read', () => {
    expect(spokenSyllables('0')).toBe(1); // 영
    expect(spokenSyllables('10')).toBe(1); // 십
    expect(spokenSyllables('25')).toBe(3); // 이십오
    expect(spokenSyllables('1,100')).toBe(2); // 천백
    expect(spokenSyllables('1962년')).toBe(7); // 천구백육십이년
    expect(spokenSyllables('10,000')).toBe(1); // 만
    expect(spokenSyllables('36,000')).toBe(4); // 삼만육천
    expect(spokenSyllables('100000000')).toBe(2); // 일억
    expect(spokenSyllables('0.2')).toBe(3); // 영점이
  });
  it('leaves the comma after a number alone', () => {
    expect(spokenSyllables('2015, 그해')).toBe(6); // 이천십오 그해
  });
});

describe('paceNote (#887)', () => {
  const text = '가'.repeat(600);
  it('passes at the floor', () => {
    expect(paceNote(text, 600 / PACE_FLOOR)).toBe('말 속도 6.00음절/초');
  });
  it('says so when the narration drags', () => {
    expect(paceNote(text, 120)).toContain('기준 6에 못 미쳐요');
  });
});
