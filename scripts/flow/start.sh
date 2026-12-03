#!/usr/bin/env bash
# Takes in one request: issue → board → (when starting now) fresh branch from main.
#
#   new issue, start now:   scripts/flow/start.sh --title "할 일 정렬" --labels "type:feat,priority:normal,app:hq" --body body.md --branch feat/hq-sort
#   new issue, for later:   scripts/flow/start.sh --title "..." --labels "..." --body body.md --todo
#   existing issue, start:  scripts/flow/start.sh --issue 11 --branch feat/hq-add-task
#
# Prints the issue number on the last line.
. "$(dirname "$0")/lib.sh"

title='' labels='' body='' branch='' issue='' todo=0
while [ $# -gt 0 ]; do
  case $1 in
    --title) title=$2; shift 2 ;;
    --labels) labels=$2; shift 2 ;;
    --body) body=$2; shift 2 ;;
    --branch) branch=$2; shift 2 ;;
    --issue) issue=$2; shift 2 ;;
    --todo) todo=1; shift ;;
    *) die "unknown option $1" ;;
  esac
done

if [ -z "$issue" ]; then
  [ -n "$title" ] && [ -n "$labels" ] && [ -f "$body" ] || die "need --title, --labels and --body <file> (or --issue N)"
  case $title in *:*) echo "flow: note — titles go without a '앱:' prefix (labels say where)" >&2 ;; esac
  # REST, not `gh issue create` (GraphQL): cloud sessions only reach the repo's REST API.
  label_args=()
  IFS=',' read -ra label_list <<<"$labels"
  for l in "${label_list[@]}"; do label_args+=(-f "labels[]=$l"); done
  read -r issue url < <(gh api "repos/$OWNER/mingdom/issues" -f title="$title" -F body=@"$body" \
    "${label_args[@]}" --jq '"\(.number) \(.html_url)"')
  echo "flow: created #$issue $url"
fi

if [ "$todo" = 1 ]; then
  set_status "$issue" todo
  echo "$issue"
  exit 0
fi

# Starting now: on the board first (the user watches "지금 하는 일"), then the branch.
set_status "$issue" progress
[ -n "$branch" ] || die "need --branch <type/name> to start work (or --todo for later)"
if [ -n "$(git status --porcelain)" ]; then
  die "working tree is not clean; commit or stash the current work first (issue #$issue is In Progress)"
fi
git switch -q main
git pull -q --ff-only
git switch -q -c "$branch"
echo "flow: on branch $branch"
echo "$issue"
