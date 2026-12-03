#!/usr/bin/env bash
# Checks the board against the issues and fixes drift, then prints what is going on.
#   - closed issue not in Done      → Done
#   - open issue missing or in Done → Todo (In Progress stays)
# Run before every report.  scripts/flow/board.sh
. "$(dirname "$0")/lib.sh"

open=$(gh issue list --state open --limit 200 --json number --jq '.[].number' | sort -n)
items=$(gh project item-list "$PROJECT_NUMBER" --owner "$OWNER" --format json --limit 500 \
  --jq '.items[] | select(.content.type=="Issue") | "\(.content.number)\t\(.status // "")"')

is_open() { grep -qx "$1" <<<"$open"; }
status_of() { awk -F'\t' -v n="$1" '$1==n {print $2}' <<<"$items"; }

while IFS=$'\t' read -r n status; do
  [ -n "$n" ] || continue
  if ! is_open "$n" && [ "$status" != Done ]; then set_status "$n" done; fi
done <<<"$items"

for n in $open; do
  status=$(status_of "$n")
  if [ -z "$status" ] || [ "$status" = Done ]; then set_status "$n" todo; fi
done

echo "── 보드 (열린 이슈)"
gh project item-list "$PROJECT_NUMBER" --owner "$OWNER" --format json --limit 500 \
  --jq '.items[] | select(.content.type=="Issue" and .status!="Done") | "\(.status)\t#\(.content.number) \(.content.title)"' |
  sort | while IFS=$'\t' read -r status rest; do
    n=${rest%% *}; n=${n#\#}
    if gh issue view "$n" --json labels --jq '.labels[].name' | grep -qx blocked; then rest="$rest (막힘)"; fi
    printf '%-12s %s\n' "$status" "$rest"
  done
