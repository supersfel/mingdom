import { describe, expect, it } from 'vitest';
import { colorAt, ladderErrors, stepsByLine, type Ladder } from './ladder.ts';

const ladder: Ladder = {
  title: '바다 깊이',
  steps: [
    { value: '0m', label: '수면', level: 0 },
    { value: '200m', label: '햇빛 끝', level: 0.3 },
    { value: '4,000m', label: '심해 평원', level: 0.7 },
    { value: '10,935m', label: '챌린저 해연', level: 1 },
  ],
};
const lines = (steps: (number | undefined)[]) => [
  { title: 'a', lines: steps.map((step) => ({ say: '가', ...(step !== undefined && { step }) })) },
];

describe('ladder (#817)', () => {
  it('is optional', () => {
    expect(ladderErrors({ chapters: lines([undefined]) })).toEqual([]);
  });
  it('passes when every step is reached in order', () => {
    expect(ladderErrors({ ladder, chapters: lines([0, undefined, 1, 2, 3]) })).toEqual([]);
  });
  it('needs 4 to 12 steps with rising levels between 0 and 1', () => {
    const few = { ...ladder, steps: ladder.steps.slice(0, 3) };
    expect(ladderErrors({ ladder: few, chapters: lines([0, 1, 2]) }).join()).toContain('4~12');
    const flat = { ...ladder, steps: ladder.steps.map((x) => ({ ...x, level: 0.5 })) };
    expect(ladderErrors({ ladder: flat, chapters: lines([0, 1, 2, 3]) }).join()).toContain('level');
  });
  it('says where a step is out of range or goes back', () => {
    expect(ladderErrors({ ladder, chapters: lines([0, 1, 9, 2, 3]) }).join()).toContain('1장 3줄');
    expect(ladderErrors({ ladder, chapters: lines([0, 2, 1, 3]) }).join()).toContain('뒤로');
  });
  it('needs every step to be reached', () => {
    expect(ladderErrors({ ladder, chapters: lines([0, 1, 3]) }).join()).toContain('2단계');
  });
  it('carries the step forward and marks where it changes', () => {
    const m = stepsByLine({ ladder, chapters: lines([undefined, 0, undefined, 1]) });
    expect([...m]).toEqual([
      ['c0l1', { step: 0, from: -1 }],
      ['c0l2', { step: 0, from: 0 }],
      ['c0l3', { step: 1, from: 0 }],
    ]);
  });
});

describe('ladder colours', () => {
  it('are two #rrggbb', () => {
    const ok = { ...ladder, colors: ['#3fa7d6', '#02040a'] as [string, string] };
    expect(ladderErrors({ ladder: ok, chapters: lines([0, 1, 2, 3]) })).toEqual([]);
    const bad = { ...ladder, colors: ['blue', '#000'] as [string, string] };
    expect(ladderErrors({ ladder: bad, chapters: lines([0, 1, 2, 3]) }).join()).toContain('colors');
  });
});

describe('colorAt', () => {
  it('mixes the two colours by level', () => {
    expect(colorAt(['#000000', '#ffffff'], 0)).toBe('rgb(0,0,0)');
    expect(colorAt(['#000000', '#ffffff'], 0.5)).toBe('rgb(128,128,128)');
    expect(colorAt(['#3fa7d6', '#02040a'], 1)).toBe('rgb(2,4,10)');
  });
});
