import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  colorAt,
  countUp,
  downScreen,
  ladderErrors,
  photosAsCards,
  shadeAt,
  stepsByLine,
  worldByLine,
  type Ladder,
} from './ladder.ts';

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
  it('goes down the screen, or up it when the journey climbs (#823)', () => {
    expect([0, 0.3, 1].map((lv) => downScreen(ladder, lv))).toEqual([0, 0.3, 1]);
    expect([0, 0.25, 1].map((lv) => downScreen({ ...ladder, up: true }, lv))).toEqual([1, 0.75, 0]);
  });
  it('takes only true or false for up', () => {
    const odd = { ...ladder, up: 'yes' as unknown as boolean };
    expect(ladderErrors({ ladder: odd, chapters: lines([0, 1, 2, 3]) }).join()).toContain('up');
  });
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

it('keeps the world where we are while a chapter title is up (#827)', () => {
  const chapters = [...lines([0, 1]), ...lines([undefined, 2])];
  expect([...worldByLine({ ladder, chapters })].filter(([key]) => /^c\d+$/.test(key))).toEqual([
    ['c0', { step: 0, from: 0 }],
    ['c1', { step: 1, from: 1 }],
  ]);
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

describe('shadeAt: how dark the world is, apart from the gauge (#821)', () => {
  const sea: Ladder = {
    ...ladder,
    steps: ladder.steps.map((s, i) => ({ ...s, shade: [0, 0.5, 0.9, 1][i]! })),
  };

  it('follows the steps, evenly in between', () => {
    expect(shadeAt(sea, 0)).toBe(0);
    expect(shadeAt(sea, 0.3)).toBeCloseTo(0.5);
    expect(shadeAt(sea, 0.5)).toBeCloseTo(0.7);
    expect(shadeAt(sea, 1)).toBe(1);
  });

  it('is the level itself for a ladder without shades', () => {
    expect(shadeAt(ladder, 0.3)).toBeCloseTo(0.3);
    expect(shadeAt(ladder, 0.62)).toBeCloseTo(0.62);
  });

  it('refuses a shade outside 0~1', () => {
    const bad = { ...ladder, steps: ladder.steps.map((s) => ({ ...s, shade: 1.2 })) };
    expect(ladderErrors({ ladder: bad, chapters: lines([0, 1, 2, 3]) }).join()).toContain('shade');
  });
});

describe('the ladder on the right (#821)', () => {
  it('refuses a step name so long it covers the picture', () => {
    const long = {
      ...ladder,
      steps: ladder.steps.map((s, i) => (i === 1 ? { ...s, label: '햇빛이 약해지는 선' } : s)),
    };
    expect(ladderErrors({ ladder: long, chapters: lines([0, 1, 2, 3]) }).join()).toContain(
      '200m · 햇빛이 약해지는 선',
    );
    expect(ladderErrors({ ladder, chapters: lines([0, 1, 2, 3]) })).toEqual([]);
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
  it('counts years without a comma, as the step is written (#914)', () => {
    expect(countUp('1946년', '1986년', 0.5)).toBe('1966년');
    expect(countUp('200m', '1,000m', 0.99)).toBe('992m');
    expect(countUp('1,000m', '300m', 0.1)).toBe('930m');
  });
  it('just switches when the units differ or there is no number', () => {
    expect(countUp('340m', '2km', 0.5)).toBe('2km');
    expect(countUp('바닥', '2km', 0.5)).toBe('2km');
  });
  it('never drops to a wrong 0 on the way between small values (#856)', () => {
    expect(countUp('0.5mm', '0.08mm', 0.5)).toBe('0.08mm');
    expect(countUp('2.5억 년', '6억 년', 0)).toBe('2.5억 년');
    const dir = new URL('../../long/', import.meta.url);
    for (const f of readdirSync(dir).filter((n) => n.endsWith('.json'))) {
      const { ladder } = JSON.parse(readFileSync(new URL(f, dir), 'utf8')) as { ladder?: Ladder };
      ladder?.steps.slice(1).forEach((s, i) => {
        const before = ladder.steps[i]!.value;
        const signs = [before, s.value].map((v) => Math.sign(parseFloat(v.replace(/,/g, ''))));
        if (signs[0] !== signs[1] || signs[0] === 0) return;
        for (const k of [0.2, 0.5, 0.8])
          expect(countUp(before, s.value, k), `${f} ${before} → ${s.value}`).not.toMatch(
            /^0(?![.\d])/,
          );
      });
    }
  });
});

describe('photosAsCards (#1036)', () => {
  const colors: [string, string] = ['#112233', '#000000'];
  it('floats photos as cards only over a coloured world that should show', () => {
    expect(photosAsCards({ colors })).toBe(true);
    expect(photosAsCards({ colors, photos: 'full' })).toBe(false);
    expect(photosAsCards({})).toBe(false);
    expect(photosAsCards(undefined)).toBe(false);
  });
});
