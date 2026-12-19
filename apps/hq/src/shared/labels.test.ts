import { describe, expect, it } from 'vitest';
import { displayLabels } from './labels.ts';

describe('displayLabels', () => {
  it('turns label names into short Korean tags', () => {
    expect(displayLabels(['type:feat', 'priority:high', 'app:hq'])).toEqual(['기능', '중요', 'hq']);
  });

  it('hides noise: normal/low priority and the blocked label (shown as a badge instead)', () => {
    expect(displayLabels(['type:fix', 'priority:normal', 'priority:low', 'blocked'])).toEqual([
      '버그',
    ]);
  });

  it('keeps unknown labels as-is and caps the count', () => {
    expect(displayLabels(['area:repo', 'wip', 'x', 'y'], 3)).toEqual(['레포', 'wip', 'x']);
  });

  it('names the always-open label (#654)', () => {
    expect(displayLabels(['ongoing'])).toEqual(['늘 열림']);
  });
});
