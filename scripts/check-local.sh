#!/usr/bin/env bash
# Same checks as `pnpm check`, for when Windows blocks turbo.exe. Stops at the first failure
# (exit code != 0), so a PR is never opened or merged on top of a failing check.
set -euo pipefail
pnpm -s format:check
for task in typecheck test build; do
  echo "== $task"
  pnpm -r --workspace-concurrency=1 run "$task"
done
echo "check-local: all passed"
