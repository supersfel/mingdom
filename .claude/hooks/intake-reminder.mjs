// UserPromptSubmit hook: every message from the user starts with the same intake steps,
// so the board (what the user watches on the dashboard) never falls behind. Prints context for Claude.
console.log(`[mingdom 작업 흐름 — 메시지마다 (CLAUDE.md 1-1, .claude/skills/intake)]
1. 요청을 나눈다. 질문·상태 확인만이면 이슈 없이 답한다.
2. 요청마다: 열린 이슈와 겹치는지 보고, 없으면 만든다 — 일을 시작하기 전에.
   지금 할 일:  bash scripts/flow/start.sh --title … --labels … --body … --branch …
   나중 일:     bash scripts/flow/start.sh … --todo
   하던 일을 멈추면: bash scripts/flow/status.sh <번호> todo (이슈에 어디까지 했는지 코멘트)
3. 끝낼 때는 항상: bash scripts/flow/ship.sh --title … --body pr.md --review review.md
   (검사 → PR → 셀프리뷰 → CI → 머지 → 배포 → 보드 정리. 손으로 단계를 이어 붙이지 않는다)
4. 머지 없이 끝난 일은 이슈를 닫고, 보고 전에 bash scripts/flow/board.sh`);
