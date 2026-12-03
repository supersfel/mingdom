---
name: dev-flow
description: mingdom 레포의 기본 작업 흐름. 기능 추가, 버그 수정, 리팩터링 등 코드를 바꾸는 모든 요청에서 사용한다. 브랜치 생성 → TDD 구현 → 성능·보안 리팩터링 → pnpm check → PR → 셀프리뷰 → squash merge 까지 사용자 허락 없이 끝까지 진행한다.
---

# dev-flow: 브랜치 → 구현 → PR → 셀프리뷰 → 머지

사용자는 폰에서 지시만 한다. 이 흐름 전체를 **묻지 않고 끝까지** 수행한다.

**명령으로 돌린다** (단계를 손으로 이어 붙이지 않는다):

```bash
bash scripts/flow/start.sh --title "<요약>" --labels "type:feat,priority:normal,app:hq" --body issue.md --branch feat/<name>
# … TDD로 구현, 커밋 …
bash scripts/flow/ship.sh --title "feat(hq): <요약>" --body pr.md --review review.md
```

`ship.sh`는 검사(`scripts/check-local.sh`) → push → PR → 셀프리뷰 코멘트 → CI 대기 → squash 머지 → 바뀐 앱 배포(토큰 있으면 Actions 확인, 없으면 손 배포) → 닫힌 이슈 Done → 보드 점검까지 한다. 어느 단계든 실패하면 거기서 멈춘다.
pr.md에는 `Closes #N`(일부만이면 `Refs #N`)이 꼭 있어야 하고, review.md는 셀프리뷰(확인한 것, 고친 것, 남긴 것)다. 아래 절은 각 단계에서 무엇을 판단하는지 설명한다.

## 0. 계획

- 요청을 한 문장 목표로 정리하고, 완료 기준(어떤 테스트가 통과하면 끝인지)을 정한다.
- 크면 PR 단위로 쪼갠다. 한 PR = 한 목적.
- 이슈를 만든다 (이미 있으면 그것을 쓴다). 제목은 "붕어빵:" 같은 말머리 없이 짧게 쓴다 (분류는 레이블과 대시보드 아이콘이 보여준다). 레이블과 보드 상태는 CLAUDE.md "이슈·프로젝트 보드"를 따른다.

```bash
gh issue create --title "<요약>" --body-file <파일> --label "type:feat,priority:normal,area:repo"
item=$(gh project item-add 2 --owner supersfel --url <이슈 URL> --format json --jq .id)
# 작업을 시작하면 In Progress로 (ID는 CLAUDE.md "이슈·프로젝트 보드" 참고)
gh project item-edit --id "$item" --project-id PVT_kwHOBODxms4BuPN9 \
  --field-id PVTSSF_lAHOBODxms4BuPN9zhsUqDI --single-select-option-id 47fc9ee4
```

## 1. 브랜치

```powershell
git switch main
git pull --ff-only
git switch -c <type>/<short-kebab-name>   # feat/ fix/ refactor/ perf/ chore/ docs/ test/
```

작업 트리가 더러우면 먼저 원인을 확인한다. 남의(사용자의) 변경을 지우지 않는다.

## 2. 구현 (TDD)

`tdd` 스킬을 따른다. Red → Green → Refactor. 단계마다 커밋해도 좋다.

## 3. 성능·보안 리팩터링

`perf-security-review` 스킬을 따른다. 최소 한 번은 성능 관점에서 코드를 다시 본다.

## 4. 검증

```powershell
pnpm format
pnpm check
```

실패하면 고친다. 통과할 때까지 PR을 올리지 않는다. 테스트를 지우거나 skip 해서 통과시키지 않는다.

화면(CSS, 색, 컴포넌트)을 바꿨으면 `.claude/skills/ui-check`로 라이트·다크 × 펼침·커버를 검사해 대비 미달 0개를 확인한다.

## 5. 커밋과 PR

```powershell
git add -A
git commit -m "<type>(<scope>): <요약>"
git push -u origin HEAD
gh pr create --base main --title "<type>(<scope>): <요약>" --body-file <본문 파일>
```

- 본문은 `.github/pull_request_template.md` 형식을 채운다 (임시 파일에 써서 `--body-file`로).
- 본문에 `Closes #<이슈번호>`를 넣어 머지 때 이슈가 자동으로 닫히게 한다.
- 앱에 영향이 있으면 `apps/<name>/PROJECT.md`를 같은 PR에서 갱신한다.
- 커밋 메시지 끝에 Co-Authored-By 줄, PR 본문 끝에 Claude Code 생성 표기를 붙인다.

## 6. 셀프리뷰

```powershell
gh pr diff
```

리뷰어 입장에서 diff 전체를 다시 읽는다. 확인할 것:

- 요구사항을 정말 다 만족하나? 빠진 엣지 케이스는?
- 테스트가 동작을 검증하나, 구현을 따라 쓴 것뿐인가?
- 보안 (입력 검증, 비밀값 노출, 인젝션, 권한), 성능 (불필요한 반복, N+1, 큰 번들)
- 이름, 중복, 죽은 코드, 남은 console.log / TODO
- 가능하면 `code-review` 스킬(medium)도 돌린다.

문제를 찾으면 고치고 커밋·푸시한 뒤 `pnpm check`를 다시 돌린다.
리뷰 결과는 PR 코멘트로 남긴다 (`gh pr comment --body-file …`): 확인한 것, 고친 것, 남긴 것과 이유.

## 7. 머지

```powershell
gh pr checks --watch            # GitHub CI(check)가 통과할 때까지 기다린다. 실패면 머지하지 않는다
gh pr merge --squash --delete-branch
git switch main
git pull --ff-only
```

- 머지 조건: 로컬 `pnpm check`(또는 `bash scripts/check-local.sh`) 통과 + **PR의 GitHub CI 통과** + 셀프리뷰 완료 + 미해결 문제 없음.

## 8. 배포와 보고

- 배포는 머지 후 GitHub Actions(Deploy)가 바뀐 앱만 자동으로 한다. `gh run list --workflow deploy.yml --limit 1`로 성공을 확인하고, 실패하면 고친다 (`deploy` 스킬). 토큰이 아직 없으면 손으로 배포한다.
- 작업 시작 때 이슈를 보드 `In Progress`로 옮겨 두면 대시보드 "지금 하는 일"에 바로 보인다. 이슈 본문 "## 목표"가 카드 설명이 되니 한두 문장으로 분명하게 쓴다.
- 사용자에게 짧게 보고: 한 일 1~3줄, PR 링크, 확인 방법(대시보드·앱 주소, 스크린샷).
