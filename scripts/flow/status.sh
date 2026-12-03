#!/usr/bin/env bash
# Moves an issue on the board.  scripts/flow/status.sh <issue> todo|progress|done|blocked ["why"]
#   blocked: adds the blocked label and the reason as a comment (status stays Todo).
. "$(dirname "$0")/lib.sh"
n=${1:?issue number}; status=${2:?todo|progress|done|blocked}; why=${3:-}
if [ "$status" = blocked ]; then
  [ -n "$why" ] || die "say why it is blocked"
  # REST (works in cloud sessions too, unlike `gh issue edit/comment`).
  gh api "repos/$OWNER/mingdom/issues/$n/labels" -f 'labels[]=blocked' >/dev/null
  gh api "repos/$OWNER/mingdom/issues/$n/comments" -f body="막힌 이유($(date +%F)): $why" >/dev/null
  set_status "$n" todo
else
  set_status "$n" "$status"
fi
