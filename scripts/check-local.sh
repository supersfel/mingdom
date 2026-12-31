#!/usr/bin/env bash
# Same checks as `pnpm check`, for when Windows blocks turbo.exe. Fails (exit code != 0) when any
# check fails, so a PR is never opened or merged on top of a failing check.
#
# The checks do not depend on each other, so they run in two lanes at once: the tests, and
# everything else. Two test suites at a time keeps memory use low on this 16 GB PC. Output is kept
# in files and printed whole, so the lanes do not mix.
set -euo pipefail
logs=$(mktemp -d)
trap 'rm -rf "$logs"' EXIT

light() {
  pnpm -s format:check &&
    pnpm -r --workspace-concurrency=1 run typecheck &&
    pnpm -r --workspace-concurrency=1 run build
}
tests() { pnpm -r --workspace-concurrency=2 run test; }

light >"$logs/light" 2>&1 &
light_pid=$!
tests >"$logs/tests" 2>&1 &
tests_pid=$!

failed=''
wait "$light_pid" || failed="$failed format/typecheck/build"
wait "$tests_pid" || failed="$failed test"
cat "$logs/light" "$logs/tests"
if [ -n "$failed" ]; then
  echo "check-local: FAILED:$failed" >&2
  exit 1
fi
echo "check-local: all passed"
