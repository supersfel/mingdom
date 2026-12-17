import { describe, expect, it } from 'vitest';
import { ciVerdict } from './ci-verdict';

const run = (status: string, conclusion: string | null = null) => ({ status, conclusion });

describe('ciVerdict (#588)', () => {
  it('waits while no check has registered yet', () => {
    expect(ciVerdict([])).toBe('pending');
  });

  it('waits while any check is still running', () => {
    expect(ciVerdict([run('completed', 'success'), run('in_progress'), run('queued')])).toBe(
      'pending',
    );
  });

  it('passes when every check finished as success, skipped or neutral', () => {
    expect(
      ciVerdict([
        run('completed', 'success'),
        run('completed', 'skipped'),
        run('completed', 'neutral'),
      ]),
    ).toBe('pass');
  });

  it('fails as soon as a finished check did not pass, even if others still run', () => {
    expect(ciVerdict([run('completed', 'failure'), run('in_progress')])).toBe('fail');
    expect(ciVerdict([run('completed', 'cancelled')])).toBe('fail');
    expect(ciVerdict([run('completed', 'timed_out')])).toBe('fail');
  });
});
