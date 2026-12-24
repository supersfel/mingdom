import { describe, expect, it } from 'vitest';
import type { Photos } from './photos.ts';
import { checkScript, SAMPLES, type Script } from './script.ts';
import { frameOf, glue, lifeShots } from './shots.ts';

const life: Script = {
  ...SAMPLES.life,
  who: '로제타 홀 (1865~1951)',
  hook: { ...SAMPLES.life.hook, photo: 'File:R.jpg', focus: '50% 0%' },
  lines: [
    { say: 'a', photo: 'File:Husband.jpg' },
    { say: 'b', focus: '50% 20%', zoom: 2 },
    { say: 'c', photo: 'File:Husband2.jpg', who: '남편 윌리엄 홀' },
    { say: 'd', zoom: 1.5 },
    { say: 'e', photo: 'File:R.jpg' },
    { say: 'f', photo: 'File:R.jpg', who: '' },
  ],
};
const shot = (key: string) => lifeShots(life).find((s) => s.key === key)!;

describe('whose name is on the photo (#755)', () => {
  it('is on the opening photo and wherever that same photo returns', () => {
    expect(shot('hook').who).toBe('로제타 홀 (1865~1951)');
    expect(shot('line4').who).toBe('로제타 홀 (1865~1951)');
  });
  it('never lands on someone else; another name can be given and stays with the photo', () => {
    expect(shot('line0').who).toBe('');
    expect(shot('line1').who).toBe('');
    expect(shot('line2').who).toBe('남편 윌리엄 홀');
    expect(shot('line3').who).toBe('남편 윌리엄 홀');
    expect(shot('line5').who).toBe('');
  });
  it('covers every beat, the closing ones keep the last shot', () => {
    expect(lifeShots(life).map((s) => s.key)).toEqual([
      'hook',
      ...life.lines.map((_, i) => `line${i}`),
    ]);
  });
  it('checks a name given for a line', () => {
    const bad = { ...SAMPLES.life, lines: SAMPLES.life.lines.map((l) => ({ ...l, who: 3 })) };
    expect(checkScript(bad).join()).toMatch(/이름표/);
  });
});

describe('framing (#755)', () => {
  const photo = (ratio?: number): Photos[string] => ({
    file: 'a.jpg',
    credit: '',
    ...(ratio ? { ratio } : {}),
  });
  it('shows an upright photo whole unless the script frames it', () => {
    expect(frameOf(shot('line0'), photo(0.7)).whole).toBe(true);
    expect(frameOf(shot('line1'), photo(0.7)).whole).toBe(false);
    expect(frameOf(shot('hook'), photo(0.7)).whole).toBe(false);
  });
  it('fills the frame with a wide photo', () => {
    expect(frameOf(shot('line0'), photo(1.4)).whole).toBe(false);
    expect(frameOf(shot('line0'), photo()).whole).toBe(false);
  });
});

describe('title breaks (#753)', () => {
  it('keeps 못·안 with the word they deny', () => {
    expect(glue('간수가 평생 못 잊은 사형수')).toBe('간수가 평생 못\u00a0잊은 사형수');
    expect(glue('안 돌아온 배')).toBe('안\u00a0돌아온 배');
    expect(glue('치안 담당 김안 선생')).toBe('치안 담당 김안 선생');
  });
});
