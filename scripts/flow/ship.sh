#!/usr/bin/env bash
# Ships the current branch, the same way every time:
#   checks → push → PR → self-review comment → wait for CI → squash merge → deploy → board tidy.
# Commit your work first. Stops at the first failure (nothing after it runs).
#
#   scripts/flow/ship.sh --title "fix(hq): …" --body pr.md --review review.md
#
# pr.md must link its issues ("Closes #N", or "Refs #N" for partial work).
. "$(dirname "$0")/lib.sh"

title='' body='' review=''
while [ $# -gt 0 ]; do
  case $1 in
    --title) title=$2; shift 2 ;;
    --body) body=$2; shift 2 ;;
    --review) review=$2; shift 2 ;;
    *) die "unknown option $1" ;;
  esac
done
[ -n "$title" ] && [ -f "$body" ] && [ -f "$review" ] || die "need --title, --body <file>, --review <file>"

branch=$(git branch --show-current)
[ "$branch" != main ] || die "on main; work on a branch (scripts/flow/start.sh)"
[ -z "$(git status --porcelain)" ] || die "uncommitted changes; commit them first"
git fetch -q origin main
[ "$(git rev-list --count origin/main..HEAD)" -gt 0 ] || die "no commits to ship"

refs=$(node -e "import('./packages/utils/src/issue-refs.ts').then((m) => { const r = m.issueRefs(require('fs').readFileSync(process.argv[1], 'utf8')); console.log(r.closes.join(' ') + '|' + r.refs.join(' ')); })" "$body")
closes=${refs%%|*}
[ -n "$refs" ] && [ "$refs" != '|' ] || die "PR body links no issue (add 'Closes #N' or 'Refs #N')"

echo "== 1/6 검사"
bash scripts/check-local.sh

echo "== 2/6 PR"
git push -q -u origin HEAD
# Reuse only an OPEN pull request: a branch name used before (merged long ago) must not
# make this ship "merge" that old PR and drop the new commits (2026-12-03, #126 vs #106).
url=$(gh pr view --json url,state --jq 'select(.state == "OPEN") | .url' 2>/dev/null || true)
if [ -z "$url" ]; then
  url=$(gh pr create --base main --title "$title" --body-file "$body" | tail -1)
fi
echo "$url"

echo "== 3/6 셀프리뷰 코멘트"
gh pr comment "$url" --body-file "$review" >/dev/null

echo "== 4/6 CI"
# Checks take a few seconds to register after the push.
for _ in $(seq 1 30); do
  out=$(gh pr checks "$url" 2>&1 || true)
  grep -qE $'\t(pass|fail|pending)' <<<"$out" && break
  sleep 4
done
if ! gh pr checks "$url" --watch --interval 10 >/dev/null; then
  # The watch can end early on a network hiccup (2026-12-09, #359): trust only the final state.
  sleep 5
  final=$(gh pr checks "$url" 2>&1 || true)
  # GraphQL rate limit (2026-12-17, #587): ask the REST API for this commit's check runs instead.
  if grep -q 'rate limit' <<<"$final"; then
    sha=$(git rev-parse HEAD)
    for _ in $(seq 1 60); do
      states=$(gh api "repos/supersfel/mingdom/commits/$sha/check-runs" \
        --jq '.check_runs[] | (.status + " " + (.conclusion // ""))' 2>/dev/null || true)
      [ -n "$states" ] && ! grep -qv '^completed' <<<"$states" && break
      sleep 10
    done
    final=$(sed -E 's/^completed (success|skipped|neutral)$/x\tpass/; s/^completed .*/x\tfail/; s/^[a-z_]+ $/x\tpending/' <<<"$states")
  fi
  if grep -qE $'\t(fail|pending)' <<<"$final" || ! grep -qE $'\tpass' <<<"$final"; then
    die "CI failed: $url"
  fi
fi
# Something else (a scheduled task) must not have moved this checkout meanwhile (#361).
[ "$(git branch --show-current)" = "$branch" ] ||
  die "checkout moved off $branch while waiting; switch back and ship again"

echo "== 5/6 머지"
base=$(git rev-parse origin/main)
gh pr merge "$url" --squash --delete-branch >/dev/null || true
gh pr view "$url" --json state --jq .state | grep -q MERGED || die "merge failed: $url"
to_main
git branch -q -D "$branch" 2>/dev/null || true
git push -q origin --delete "$branch" 2>/dev/null || true
head=$(git rev-parse HEAD)

echo "== 6/6 배포"
apps=$(node scripts/deploy-targets.mjs "$base" "$head")
if [ "$apps" = '[]' ]; then
  echo "배포할 앱 없음 (문서·규칙만 바뀜)"
elif gh secret list | grep -q '^CLOUDFLARE_API_TOKEN'; then
  run=''
  for _ in $(seq 1 30); do
    run=$(gh run list --workflow deploy.yml --commit "$head" --json databaseId --jq '.[0].databaseId')
    [ -n "$run" ] && break
    sleep 4
  done
  [ -n "$run" ] || die "Deploy run for $head did not start"
  gh run watch "$run" --exit-status >/dev/null || die "Deploy failed: gh run view $run --log-failed"
  echo "GitHub Actions 배포 성공: $apps"
else
  for app in $(echo "$apps" | node -e "process.stdin.on('data', (d) => console.log(JSON.parse(d).join(' ')))"); do
    (cd "apps/$app" && CI=1 pnpm run deploy >/dev/null)
    echo "손으로 배포함: $app (자동 배포 토큰 없음)"
  done
fi

for n in $closes; do set_status "$n" done; done
bash scripts/flow/board.sh
echo "flow: shipped $url"
