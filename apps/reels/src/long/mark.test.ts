import { describe, expect, it } from 'vitest';
import { cutsOf } from './cuts.ts';
import { checkLong, SAMPLE_LONG, shotsOf, type LongLine, type LongScript } from './long.ts';
import { markOnScreen } from './mark.ts';

const script = (lines: LongLine[]): LongScript => ({
  ...SAMPLE_LONG,
  chapters: [{ title: '하나', lines }],
});
const box = { width: 1920, height: 1080 };
const still = { box, ratio: 16 / 9, whole: false, focus: undefined, origin: '50% 50%', scale: 1 };

describe('a circle and a name on a part of a photo (#1093)', () => {
  it('sits on the same spot of the photo when it fits the frame exactly', () => {
    expect(markOnScreen({ ...still, spot: '25% 50%' })).toEqual({ x: 480, y: 540 });
  });
  it('follows the photo as it zooms', () => {
    const p = markOnScreen({ ...still, scale: 2, spot: '50% 75%' });
    expect(p).toEqual({ x: 960, y: 1080 });
  });
  it('allows for the part of the photo that is cut off', () => {
    // A square photo filling a wide frame: 1920 × 1920, the top kept.
    const p = markOnScreen({ ...still, ratio: 1, focus: '50% 0%', spot: '50% 50%' });
    expect(p).toEqual({ x: 960, y: 960 });
  });
  it('allows for the empty sides of a photo shown whole', () => {
    // A square photo shown whole: 1080 × 1080 in the middle.
    const p = markOnScreen({ ...still, ratio: 1, whole: true, spot: '0% 50%' });
    expect(p).toEqual({ x: 420, y: 540 });
  });
  it('is hidden once it leaves the frame', () => {
    expect(markOnScreen({ ...still, scale: 2, spot: '5% 50%' })).toBeNull();
  });
  it('goes from the script to every framing of its own photo only', () => {
    const mark = { at: '40% 60%', text: '바깥 레일' };
    const s = script([{ say: '가', image: 'File:A.jpg', mark, cuts: [{ image: 'File:B.jpg' }] }]);
    const cuts = cutsOf(
      shotsOf(s),
      [
        { key: 'hook', start: 0 },
        { key: 'c0l0', start: 3 },
      ],
      18,
    );
    const of = (key: string) => cuts.filter((c) => c.key === key).map((c) => c.mark);
    expect(of('c0l0').length).toBeGreaterThan(0);
    expect(of('c0l0').every((m) => m === mark)).toBe(true);
    expect(of('c0l0s1').every((m) => m === undefined)).toBe(true);
  });
  it('does not share a line with a punch: the big words cover the name', () => {
    const mark = { at: '40% 60%', text: '구멍' };
    const errs = checkLong(
      script([
        {
          say: '가',
          image: 'File:A.jpg',
          punch: '스물두 개',
          cuts: [{ image: 'File:B.jpg', mark }],
        },
        { say: '가', image: 'File:C.jpg', mark },
      ]),
    ).filter((e) => e.includes('mark'));
    expect(errs).toHaveLength(1);
    expect(errs[0]).toContain('1장 1줄');
  });
  it('needs a spot in percent and a short name', () => {
    const errs = checkLong(
      script([
        { say: '가', image: 'File:A.jpg', mark: { at: 'left', text: '구멍' } },
        { say: '가', image: 'File:B.jpg', mark: { at: '10% 10%', text: ' ' } },
        {
          say: '가',
          image: 'File:C.jpg',
          cuts: [
            {
              image: 'File:D.jpg',
              mark: { at: '10% 10%', text: '아주 길어서 한눈에 안 들어오는 이름표' },
            },
          ],
        },
        { say: '가', image: 'File:E.jpg', mark: { at: '10% 10%', text: '공기가 드는 길' } },
      ]),
    ).filter((e) => e.includes('mark'));
    expect(errs.map((e) => e.slice(0, 5))).toEqual(['1장 1줄', '1장 2줄', '1장 3줄']);
  });
});
