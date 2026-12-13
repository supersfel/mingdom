# Shared bits for scripts/flow/*. Source it: . "$(dirname "$0")/lib.sh"
set -euo pipefail

OWNER=supersfel
PROJECT_NUMBER=2
PROJECT_ID=PVT_kwHOBODxms4BuPN9
STATUS_FIELD=PVTSSF_lAHOBODxms4BuPN9zhsUqDI
declare -A STATUS_OPTION=([todo]=f75ad846 [progress]=47fc9ee4 [done]=98236657)

ROOT=$(git rev-parse --show-toplevel)
cd "$ROOT"

die() { echo "flow: $*" >&2; exit 1; }

# A linked worktree (the autopilot's own folder, #441) cannot check out main while the main
# folder has it, so there it works on a detached origin/main instead.
in_worktree() { [ "$(git rev-parse --git-dir)" != "$(git rev-parse --git-common-dir)" ]; }
to_main() {
  if in_worktree; then
    git fetch -q origin main
    git switch -q --detach origin/main
  else
    git switch -q main
    git pull -q --ff-only
  fi
}

# Board item id of an issue (adds the issue to the board when it is not there yet).
item_id() {
  local n=$1 id
  id=$(gh project item-list "$PROJECT_NUMBER" --owner "$OWNER" --format json --limit 500 \
    --jq ".items[] | select(.content.number==$n) | .id")
  if [ -z "$id" ]; then
    id=$(gh project item-add "$PROJECT_NUMBER" --owner "$OWNER" \
      --url "https://github.com/$OWNER/mingdom/issues/$n" --format json --jq .id)
  fi
  echo "$id"
}

# set_board <issue> todo|progress|done — moves the board item directly (GraphQL).
set_board() {
  local n=$1 status=$2
  local option=${STATUS_OPTION[$status]:-}
  [ -n "$option" ] || die "unknown status '$status' (todo|progress|done)"
  # Explicit returns: inside `if set_board …` bash ignores `set -e`, so a failure must say so.
  local item
  item=$(item_id "$n") && [ -n "$item" ] || return 1
  gh project item-edit --id "$item" --project-id "$PROJECT_ID" \
    --field-id "$STATUS_FIELD" --single-select-option-id "$option" >/dev/null || return 1
  echo "flow: #$n → $status"
}

# set_label <issue> todo|progress — the cloud-session way: a status label (repo REST API only),
# and .github/workflows/board.yml moves the board item.
set_label() {
  local n=$1 status=$2 other
  case $status in todo) other=progress ;; progress) other=todo ;; *) return 0 ;; esac
  gh api "repos/$OWNER/mingdom/issues/$n/labels" -f "labels[]=status:$status" >/dev/null || return 1
  gh api -X DELETE "repos/$OWNER/mingdom/issues/$n/labels/status:$other" >/dev/null 2>&1 || true
  echo "flow: #$n → $status (label status:$status, the Board workflow moves the board)"
}

# set_status <issue> todo|progress|done — board directly when we can, else the label.
set_status() {
  local n=$1 status=$2
  [ -n "${STATUS_OPTION[$status]:-}" ] || die "unknown status '$status' (todo|progress|done)"
  if set_board "$n" "$status" 2>/dev/null; then
    # Keep the label in step so the workflow never moves it back.
    [ "$status" = done ] || set_label "$n" "$status" >/dev/null 2>&1 || true
  else
    set_label "$n" "$status"
  fi
}
