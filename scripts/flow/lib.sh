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

# set_status <issue> todo|progress|done
set_status() {
  local n=$1 status=$2
  local option=${STATUS_OPTION[$status]:-}
  [ -n "$option" ] || die "unknown status '$status' (todo|progress|done)"
  gh project item-edit --id "$(item_id "$n")" --project-id "$PROJECT_ID" \
    --field-id "$STATUS_FIELD" --single-select-option-id "$option" >/dev/null
  echo "flow: #$n → $status"
}
