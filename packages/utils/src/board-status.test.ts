import { describe, expect, it } from 'vitest';
import { boardStatus } from './board-status';

describe('boardStatus (where an issue goes on the project board)', () => {
  it('puts new and reopened issues in Todo', () => {
    expect(boardStatus({ action: 'opened', state: 'open', labels: ['type:feat'] })).toBe('todo');
    expect(boardStatus({ action: 'reopened', state: 'open', labels: [] })).toBe('todo');
  });

  it('follows the status label, also on a brand new issue', () => {
    expect(boardStatus({ action: 'opened', state: 'open', labels: ['status:progress'] })).toBe(
      'progress',
    );
    expect(boardStatus({ action: 'labeled', state: 'open', labels: ['status:todo'] })).toBe('todo');
  });

  it('prefers In Progress when both status labels are on', () => {
    expect(
      boardStatus({ action: 'labeled', state: 'open', labels: ['status:todo', 'status:progress'] }),
    ).toBe('progress');
  });

  it('moves closed issues to Done whatever the labels say', () => {
    expect(boardStatus({ action: 'closed', state: 'closed', labels: ['status:progress'] })).toBe(
      'done',
    );
  });

  it('leaves the board alone for unrelated label changes', () => {
    expect(boardStatus({ action: 'labeled', state: 'open', labels: ['type:fix'] })).toBeNull();
    expect(boardStatus({ action: 'unlabeled', state: 'open', labels: [] })).toBeNull();
    expect(boardStatus({ action: 'labeled', state: 'closed', labels: ['status:todo'] })).toBeNull();
  });
});
