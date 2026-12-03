export type BoardStatus = 'todo' | 'progress' | 'done';

/**
 * Where an issue belongs on the project board after a GitHub `issues` event.
 * Cloud sessions cannot reach the board (account-level API), so they set `status:*`
 * labels and the Board workflow moves the item. null = leave the board alone.
 */
export function boardStatus(event: {
  action: string;
  state: string;
  labels: readonly string[];
}): BoardStatus | null {
  if (event.action === 'closed') return 'done';
  if (event.state !== 'open') return null;
  const isNew = event.action === 'opened' || event.action === 'reopened';
  if (event.labels.includes('status:progress')) return 'progress';
  if (event.labels.includes('status:todo')) return 'todo';
  return isNew ? 'todo' : null;
}
