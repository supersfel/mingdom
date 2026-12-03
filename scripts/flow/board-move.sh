#!/usr/bin/env bash
# Moves one issue on the project board (needs a token that can edit the board: GraphQL + project).
# Used by .github/workflows/board.yml. Usage: scripts/flow/board-move.sh <issue> todo|progress|done
. "$(dirname "$0")/lib.sh"
[ $# -eq 2 ] || die "usage: board-move.sh <issue> todo|progress|done"
set_board "$1" "$2"
