---
name: intake
description: 사용자 메시지(지시)를 받을 때마다 가장 먼저 쓰는 접수 절차. 열린 이슈를 확인해 겹치면 그 이슈를 쓰고, 없으면 요청마다 이슈를 만들어 GitHub Projects 보드에 올리고 상태(Todo/In Progress)를 맞춘다. 사용자가 대시보드 "지금 하는 일"로 Claude가 뭘 하는지 보기 때문에, 작업 중 새 지시가 와도 매번 한다. 질문만 한 메시지에는 이슈를 만들지 않는다.
---

# intake: 요청 접수 → 이슈 → 보드

사용자는 폰에서 여러 지시를 **비동기로 계속** 보낸다 (사용자 지시 2026-12-03).
사용자는 대시보드(https://mingdom-hq.supersfel.workers.dev)의 "지금 하는 일"(= 보드 `In Progress`)과 할 일 목록으로 진행을 본다.
그러니 **일을 시작하기 전에** 보드부터 맞춘다.

> 명령: 이 절차는 `scripts/flow/start.sh`·`status.sh`·`board.sh`가 한다. 아래 gh 명령은 스크립트가 안 될 때만 손으로.

## 1. 메시지를 나눈다

- 한 메시지에 요청이 여러 개면 요청별로 나눈다. ("붕어빵 PR 머지" + "티켓 디자인" = 2개)
- **질문·상태 확인만**("DB 뭐 써?", "배포됐어?")이면 이슈 없이 답한다.
- 버그 제보(스크린샷 포함)는 `type:fix` 요청이다.

## 2. 겹치는 이슈부터 찾는다

```bash
gh issue list --state open --json number,title,labels --jq '.[]|"\(.number) \(.title)"'
gh issue list --state open --search "<키워드>"
```

- 같은 일이 이미 있으면 새로 만들지 않고 그 이슈에 코멘트로 새 요청을 적는다 (사용자 말 요약 + 날짜).

## 3. 없으면 만든다

- 제목은 말머리 없이 짧게 (분류는 레이블이 한다). 본문은 `.github/ISSUE_TEMPLATE/task.md` 형식 (목표 첫 문단이 대시보드 카드 설명이 된다).
- 레이블: `type:*` 1개, `priority:*` 1개, `app:<앱>` 또는 `area:repo`.

```bash
url=$(gh issue create --title "<요약>" --body-file <파일> --label "type:fix,priority:high,app:hq")
item=$(gh project item-add 2 --owner supersfel --url "$url" --format json --jq .id)
```

## 4. 상태를 맞춘다

- **접수하자마자, 조사·코드 읽기보다 먼저** `In Progress`로 옮긴다 (사용자 지시 2026-12-03: "너가 뭐 하는지 잘 안 보인다"). 몇 분 만에 끝나는 짧은 일도 예외 없다. 사용자는 대시보드 "지금 하는 일"로 이걸 본다.
- **지금 바로 하는 일**: `In Progress` (`47fc9ee4`). 동시에 여러 개여도 지금 손대는 것만.
- **나중에 할 일**(대기열): `Todo` (`f75ad846`) — 보드에 넣기만 하면 기본이 Todo가 아니므로 명시한다.
- 하던 일을 멈추고 급한 일로 넘어가면, 멈춘 일은 `Todo`로 돌리고 이슈 코멘트에 어디까지 했는지 남긴다.
- 막히면 `blocked` 레이블 + 이유 코멘트.
- **클라우드 세션**에서는 `gh project`가 막힌다. `status.sh`가 대신 `status:todo`/`status:progress` 레이블을 달고, Board 워크플로가 보드를 옮긴다. 손으로 할 때도 레이블로:

```bash
gh api repos/supersfel/mingdom/issues/<번호>/labels -f 'labels[]=status:progress'
gh api -X DELETE repos/supersfel/mingdom/issues/<번호>/labels/status:todo
```

```bash
gh project item-edit --id "$item" --project-id PVT_kwHOBODxms4BuPN9 \
  --field-id PVTSSF_lAHOBODxms4BuPN9zhsUqDI --single-select-option-id 47fc9ee4   # In Progress
# 이미 보드에 있는 이슈의 item id 찾기
gh project item-list 2 --owner supersfel --format json --limit 200 \
  --jq '.items[] | select(.content.number==<번호>) | .id'
```

## 5. 일하는 중·끝낼 때

- 일하다 찾은 버그·후속 일은 바로 이슈로 남기고 `Todo`로 둔다 (말로만 남기지 않는다).
- PR 본문에 `Closes #N` → 머지되면 이슈가 닫히고 보드가 `Done`이 된다. 머지 없이 끝난 일(조사, 질문 답)은 이슈를 직접 닫는다.
- 보고에는 이슈 번호를 적는다.
- 끝난 일은 홈 "오늘 끝낸 일"(24시간)에 보인다. 그러니 머지 없이 끝난 일도 이슈를 닫아야 거기 나온다.
- 보고 전에 보드를 한 번 훑어 닫힌 이슈가 `In Progress`에 남아 있지 않은지 본다 (있으면 `Done`).
