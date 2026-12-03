import { describe, expect, it } from 'vitest';
import { issueRefs } from './issue-refs';

describe('issueRefs', () => {
  it('finds the issues a PR closes and the ones it only mentions', () => {
    const body = 'Closes #12\ncloses #3, Fixes #40\nRefs #7\n\n#99 just a number';
    expect(issueRefs(body)).toEqual({ closes: [12, 3, 40], refs: [7] });
  });

  it('does not count the same issue twice, and ignores refs that are also closed', () => {
    expect(issueRefs('Closes #5\nCloses #5\nRefs #5\nResolves #6')).toEqual({
      closes: [5, 6],
      refs: [],
    });
  });

  it('returns nothing for a body without issue links', () => {
    expect(issueRefs('no links here')).toEqual({ closes: [], refs: [] });
  });
});
