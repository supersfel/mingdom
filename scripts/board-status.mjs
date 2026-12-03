// Prints the board status (todo | progress | done) for an `issues` event, or nothing.
// Reads ACTION, STATE and LABELS (JSON array of names) from the environment. Used by board.yml.
import { boardStatus } from '../packages/utils/src/board-status.ts';

const status = boardStatus({
  action: process.env.ACTION ?? '',
  state: process.env.STATE ?? '',
  labels: JSON.parse(process.env.LABELS || '[]'),
});
process.stdout.write(status ?? '');
