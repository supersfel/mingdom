import { describe, expect, it } from 'vitest';
import { cutsOf } from './cuts.ts';
import { checkLong, SAMPLE_LONG, shotsOf, type LongLine, type LongScript } from './long.ts';

const script = (lines: LongLine[]): LongScript => ({
  ...SAMPLE_LONG,
  chapters: [{ title: '하나', lines }],
});
const clips = [
  { key: 'hook', start: 0 },
  { key: 'c0l0', start: 3 },
];

describe('which part of a picture must stay in the frame (#831)', () => {
  it('goes from the script to every framing of that picture, and only that one', () => {
    const s = script([
      {
        say: '가',
        image: 'File:Pilot.jpg',
        at: '50% 0%',
        cuts: [{ image: 'File:Plane.jpg' }, { image: 'File:Crew.jpg', at: '20% 10%' }],
      },
    ]);
    const cuts = cutsOf(shotsOf(s), clips, 18);
    const seen = (key: string) => [...new Set(cuts.filter((c) => c.key === key).map((c) => c.at))];
    expect(seen('c0l0')).toEqual(['50% 0%']);
    expect(seen('c0l0s1')).toEqual([undefined]);
    expect(seen('c0l0s2')).toEqual(['20% 10%']);
  });
  it('must be two percentages, on the line and on its cuts', () => {
    const errs = checkLong(
      script([
        { say: '가', image: 'File:A.jpg', at: 'top' },
        { say: '가', image: 'File:B.jpg', cuts: [{ image: 'File:C.jpg', at: '50% 200%' }] },
        { say: '가', image: 'File:D.jpg', at: '50% 100%' },
      ]),
    ).filter((e) => e.includes('at은'));
    expect(errs).toHaveLength(2);
    expect(errs[0]).toContain('1장 1줄');
    expect(errs[1]).toContain('1장 2줄');
  });
});
