/** One check run, as GitHub's REST API `commits/{sha}/check-runs` lists it. */
export type CheckRun = { status: string; conclusion: string | null };

const OK = new Set(['success', 'skipped', 'neutral']);

/**
 * Whether a commit's CI passed, from its check runs (REST, so the GraphQL rate limit cannot
 * stop scripts/flow/ship.sh, #588). Fails as soon as one finished check did not pass;
 * passes only when every check finished well; otherwise (none yet, or some running) waits.
 */
export function ciVerdict(runs: readonly CheckRun[]): 'pass' | 'fail' | 'pending' {
  if (runs.some((r) => r.status === 'completed' && !OK.has(r.conclusion ?? ''))) return 'fail';
  if (runs.length === 0 || runs.some((r) => r.status !== 'completed')) return 'pending';
  return 'pass';
}
