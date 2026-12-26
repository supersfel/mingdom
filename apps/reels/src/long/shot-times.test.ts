import { describe, expect, it } from 'vitest';
import type { LongScript } from './long.ts';
import { shotTimes } from './shot-times.ts';

const pic = (n: number) => ({ image: `File:${n}.jpg` });
const script = {
  chapters: [
    {
      title: '하나',
      lines: [
        { say: '가', ...pic(1), cuts: [pic(2)] },
        { say: '나', ...pic(3), step: 0 },
        { say: '다', ...pic(4), cuts: [pic(5)], step: 1 },
      ],
    },
  ],
} as unknown as LongScript;
const clips = [
  { key: 'hook', start: 0, end: 4 },
  { key: 'c0l0', start: 4, end: 14 },
  { key: 'c0l1', start: 14, end: 15 },
  { key: 'c0l2', start: 20, end: 30 },
];

describe('shotTimes', () => {
  it('사진마다 그 사진이 떠 있는 때를 하나씩 고른다', () => {
    expect(shotTimes(script, clips).slice(0, 2)).toEqual([7, 12]);
  });
  it('단계에 도착하는 줄은 게이지 화면을 고르되 줄 밖으로 나가지 않는다', () => {
    const [, , short, long, cut] = shotTimes(script, clips);
    expect(short).toBeLessThan(15);
    expect(long).toBe(21.5);
    expect(cut).toBe(28);
  });
  it('음성이 없는 줄은 이름을 대며 멈춘다', () => {
    expect(() => shotTimes(script, clips.slice(0, 2))).toThrow('c0l1');
  });
});
