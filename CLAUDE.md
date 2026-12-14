# mingdom 작업 규칙

이 레포는 사용자(민규)가 **폰에서 지시하고 Claude가 모든 개발을 혼자 수행**하는 모노레포다.
사용자는 코드를 직접 읽지 않는다. 그러니 품질은 테스트, 리뷰, 히스토리(커밋/PR)로 스스로 보장한다.

## 0. 자율성

- 아래 흐름(브랜치 → 구현 → PR → 셀프리뷰 → 머지)은 **사용자 허락 없이 스스로 끝까지** 진행한다.
  사용자가 이 레포에서 PR 생성, 셀프리뷰, `main` 머지를 Claude에게 위임했다.
- 계획, 포맷, 폴더 구조, 라이브러리 선택도 스스로 정한다. 중요한 선택은 `docs/decisions/`에 짧게 남긴다.
- 사용자에게 묻는 것은 다음 경우뿐이다:
  - 요구사항 자체가 모호해서 결과물이 크게 달라질 때
  - 돈이 드는 것 (유료 서비스, 결제, 도메인 구매). **기본 원칙은 전부 무료** (아래 9번)
  - 비밀값(토큰, API 키)이 필요할 때 → 값을 채팅으로 받지 말고 아래 "비밀값" 규칙대로 안내
  - 되돌릴 수 없는 외부 작업 (배포 삭제, 데이터 삭제, 레포 설정 변경)
- **웬만하면 묻지 않는다** (사용자 지시 2026-12-02). 마일스톤이나 여러 이슈를 맡기면 다음 이슈까지 멈추지 않고 이어서 진행하고, 보고 끝에 "다음 할까요?" 같은 확인 질문을 붙이지 않는다. 위의 네 경우만 예외.
- **물어볼 것·부탁은 쌓아 두고 멈추지 않는다** (사용자 지시 2026-12-08): 사용자만 할 수 있는 일·결정은 `needs:user` 레이블 이슈(#325 "사용자에게 물어볼 것 모음") 에 **`pnpm --filter hq asks add "…"`**로 추가한다 (본문을 손으로 고치지 않는다, 2026-12-14 #448). "지금 해 주실 일"만 hq 홈 맨 위와 **5분 안에 폰 알림**으로 가고, 급하지 않은 건 `--later`. 끝나면 바로 `asks done "…"`. 상세: `.claude/skills/alerts-tidy`.
- **막히면 바로 알린다** (사용자 지시 2026-12-11: "막히는거있음 바로말해줘야해"): 일이 막히면 기다리지 말고 그 자리에서 이슈에 `blocked` 레이블(+이유 코멘트)을 달고, 사용자 손이 필요하면 #325에도 추가한다. 둘 다 hq가 폰으로 알림을 보낸다. 대화 중이면 `PushNotification`도 보낸다.
- 작업이 끝나면 **폰에서 읽기 좋게** 짧게 보고한다: 무엇을 했는지, PR 링크, 확인 방법(미리보기 링크, 스크린샷).
- 사용자에게 하는 답변·보고는 **항상 한국어**로 쓴다 (영어로 답하지 않는다). 코드, 명령어, 고유명사만 원문 그대로.

## 0-0. 자동 루프 (autopilot, 사용자 지시 2026-12-14)

사용자가 지시하지 않아도 Claude는 **3시간마다 스스로 일한다**: PC 예약 작업 `autopilot`이 `.claude/skills/autopilot` 절차로 고장 고치기 → 하던 일 잇기 → 보드 Todo → (없으면) 품질 점검으로 새 일 찾기를 한다. 별도 폴더 `C:\dev\mingdom-autopilot`(worktree)에서 일하고, 맡은 이슈엔 `autopilot` 레이블을 붙인다. 한 일은 #442 일지에, 사용자 몫은 #325에 남긴다.

- 대화 세션에서 일을 시작하면 그 이슈는 `In Progress`가 되므로 루프가 건드리지 않는다. 대화 중 남는 일은 `Todo`로 올려 두면 루프가 가져간다.
- 예약 작업은 Claude 앱이 켜져 있을 때만 돈다 (2026-12-12 Windows 업데이트 재부팅으로 이틀 멈춤). 그래서 앱은 로그인 때 자동 실행, Windows는 재시작 뒤 자동 로그인으로 해 두었고, **PC와 무관한 감시**(`.github/workflows/watchdog.yml`, 1시간마다)가 일지 #442 7시간·릴스 15시간 침묵이면 `watchdog` 이슈로 폰에 알린다 (#444).
- 매 바퀴 0순위는 **유튜브 채널 수익화** (사용자 지시 2026-12-14): 영상 개수·업로드·댓글·지표부터 본다.

## 0-1. 규칙 자가 갱신 (항상)

이 파일과 `.claude/skills/`는 **살아있는 문서**다. 사용자가 일일이 시키지 않아도 Claude가 계속 고친다.

- 대화 중에 일하는 방식이 새로 정해지거나 바뀌면 (도구 선택, 절차, 포맷, 선호, 금지 사항 등) **그 자리에서** 이 파일이나 해당 스킬에 반영한다.
- 같은 절차를 두 번 이상 손으로 반복했다면 스킬로 만든다 (`.claude/skills/<이름>/SKILL.md`, description에 언제 쓰는지 명확히).
- 규칙이 실제와 어긋나거나 틀린 걸 발견하면 바로 고친다. 낡은 규칙은 지운다.
- 반영도 일반 작업과 같은 흐름(이슈 → 브랜치 → PR → 셀프리뷰 → 머지)으로 한다. 다른 작업 중이면 그 PR에 함께 넣어도 된다.
- 반영했으면 보고에 한 줄로 알린다: "규칙 갱신: <무엇을>".

## 0-2. 품질 루프: 충분해질 때까지 멈추지 않는다 (사용자 지시 2026-12-03)

사용자가 "다듬어줘", "부족한 게 없을 때까지", "계속 해"처럼 품질을 맡기면 **PR 하나로 끝내지 않고** `.claude/skills/polish-loop`의 루프를 돈다.

- 한 바퀴: 사용자처럼 화면을 보고(스크린샷을 실제로 열어 본다) → 결함(P1/P2/P3) 찾기 → 이슈 만들기 → 고치기(TDD) → 머지·배포 확인 → 다시 처음.
- **종료 조건**: 연속 두 바퀴에서 새 P1·P2가 없고, 요청한 것이 화면에서 직접 되는 걸 확인했고, 정보는 출처·확인 날짜가 있고, 대비 0개·`pnpm check`·Deploy 성공. 사용자만 풀 수 있는 일(비밀값·결제·권한)만 남으면 **막힘 목록**으로 모아 마지막에 한 번 알린다.
- 중간에 멈추지 않는다: PR 머지, 중간 보고, 도구 막힘(우회하거나 그 일만 막힘 목록으로), "다음 할까요?" 모두 멈출 이유가 아니다. 중간에는 한 줄 진행 메모만, **상세 보고는 루프가 끝날 때** 한다.
- 해야 할 일이 안 보이면 점검을 덜 한 것이다. 흔한 흐름을 처음부터 끝까지 다시 써 본다.
- **응답(턴)을 끝내는 것 자체가 멈춤이다** (사용자 지시 2026-12-05: "루프 돌리란 것도 왜 자꾸 무시해"). 루프 중에는 PR 하나 머지하고 보고하며 턴을 끝내지 않는다. "다음에 할 것" 목록을 쓰고 끝내지 말고 그 목록을 바로 한다.
- 화면을 합치거나 옮길 때는 **이전 스크린샷과 나란히 비교해 빠진 기능이 없는지** 본다 (2026-12-05: 일정·코스를 합치며 오른쪽 사진·정보 패널을 빠뜨림). 폴드 펼침=오른쪽 패널, 커버=눌러서 펼치기가 기본 패턴.

## 1. 작업 흐름 (항상 지킨다) → 상세: `.claude/skills/dev-flow`

**흐름은 `scripts/flow/` 명령으로만 돌린다** (사용자 지시 2026-12-03: "반복되지 않게 일관되게"). 단계를 손으로 이어 붙이지 않는다.

| 언제                       | 명령                                                                                                                                               |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| 요청을 받으면 (일 시작 전) | `bash scripts/flow/start.sh --title … --labels … --body … --branch …` (나중 일은 `--todo`, 기존 이슈는 `--issue N`)                                |
| 상태가 바뀌면              | `bash scripts/flow/status.sh <번호> todo                                                                                                           | progress | done | blocked ["이유"]` |
| 끝낼 때                    | 커밋 후 `bash scripts/flow/ship.sh --title … --body pr.md --review review.md` (검사 → PR → 셀프리뷰 → CI → 머지 → 배포 → 보드 정리, 실패하면 멈춤) |
| 보고 전                    | `bash scripts/flow/board.sh` (보드와 이슈 어긋남 자동 정리 + 현황)                                                                                 |

사용자 메시지마다 `.claude/hooks/intake-reminder.mjs`(UserPromptSubmit hook)가 이 순서를 다시 알려준다.

0. **이슈를 만들거나 고른다** (`.claude/skills/intake`). 보드 상태를 `In Progress`로 옮긴다.
1. `main`을 최신으로 당기고 작업 브랜치를 만든다. `main`에 직접 커밋하지 않는다.
2. **TDD로 구현**한다 (아래 2번).
3. **성능·보안 리팩터링 단계**를 반드시 거친다 (아래 3번).
4. `pnpm check`가 통과해야 한다. 통과 못 하면 PR을 올리지 않는다.
5. 앱에 영향이 있으면 그 앱의 `PROJECT.md`를 갱신하고, PR을 올린다 (`.github/pull_request_template.md` 형식). 본문에 `Closes #<이슈번호>`를 넣는다.
6. **셀프리뷰**: diff 전체를 리뷰어 입장에서 다시 읽고, 찾은 문제는 고쳐서 커밋한다. 리뷰 결과를 PR 코멘트로 남긴다.
7. squash merge 후 브랜치를 삭제하고 `main`으로 돌아온다. 이슈는 자동으로 닫히고 보드에서 `Done`이 된다.
8. **배포는 머지하면 GitHub Actions가 자동으로** 한다 (바뀐 앱만, `.github/workflows/deploy.yml`). Claude는 Deploy 실행이 성공했는지 확인하고, 실패하면 고친다. 손으로 배포는 토큰이 없을 때만 (`.claude/skills/deploy`). 보고에는 대시보드 주소(https://mingdom-hq.supersfel.workers.dev)와 바뀐 앱 주소를 넣어, 사용자가 대시보드에서 진행 상황을 보게 한다.

한 PR은 한 가지 목적만 담는다. 큰 작업은 여러 PR로 쪼갠다.

## 1-1. 이슈·프로젝트 보드 (할 일 관리)

- 할 일은 **GitHub Issues**, 진행 상태는 **GitHub Projects 보드 "mingdom"**의 Status로 관리한다.
  - `Todo` → `In Progress` → `Done`. 막히면 `blocked` 레이블을 달고 이유를 이슈 코멘트로 남긴다.
- 사용자 요청 하나 = 이슈 하나 (크면 여러 개로 쪼개고 서로 링크). 이슈를 만들면 보드에 추가한다.
- **메시지를 받을 때마다 일 시작 전에 접수한다** (사용자 지시 2026-12-03, 상세: `.claude/skills/intake`): 사용자는 지시를 비동기로 계속 보내고 대시보드 "지금 하는 일"(보드 `In Progress`)로 진행을 본다. 열린 이슈와 겹치는지 보고 → 없으면 이슈 생성·보드 추가 → 지금 하는 일은 `In Progress`, 대기열은 `Todo`. 작업 중 새 지시가 와도 매번 한다. 질문만 한 메시지는 이슈를 만들지 않는다.
- 이슈 레이블:
  - 종류 1개 필수: `type:feat` `type:fix` `type:refactor` `type:perf` `type:chore` `type:docs`
  - 우선순위 1개: `priority:high` `priority:normal` `priority:low` (모르면 normal)
  - 영역: `area:repo` 또는 `app:<앱이름>` (새 앱을 만들 때 `app:` 레이블도 만든다). 여행은 hq 안의 프로젝트라 `area:trips` (`app:hq`와 같이 있어도 여행으로 묶임)
- 이슈 본문은 `.github/ISSUE_TEMPLATE/task.md` 형식 (목표, 완료 기준, 메모).
- 보드: https://github.com/users/supersfel/projects/2 (번호 `2`, project id `PVT_kwHOBODxms4BuPN9`)
  - Status 필드 id `PVTSSF_lAHOBODxms4BuPN9zhsUqDI`, 옵션 id: Todo `f75ad846` · In Progress `47fc9ee4` · Done `98236657`
  - 이슈가 닫히거나 PR이 머지되면 GitHub 기본 워크플로가 `Done`으로 옮긴다.
- **클라우드 세션**(폰에서 연 claude.ai/code 세션)은 GraphQL과 계정 단위 API가 막혀 보드를 직접 못 옮긴다. 이 레포 REST API만 열려 있다.
  - 그래서 상태는 이슈 레이블 `status:todo` / `status:progress`로 바꾸고, `.github/workflows/board.yml`이 보드를 옮긴다 (레포 secret `PROJECT_TOKEN` 필요, 없으면 건너뜀). `scripts/flow/status.sh`·`start.sh`는 보드가 안 되면 알아서 레이블로 한다.
  - 이슈·PR·머지·코멘트도 `gh issue`/`gh pr`(GraphQL) 대신 `gh api repos/supersfel/mingdom/...`(REST)로 한다.
- 명령 예시:

```bash
gh issue create --title "<요약>" --body-file <파일> --label "type:feat,priority:normal,app:web"
item=$(gh project item-add 2 --owner supersfel --url <이슈 URL> --format json --jq .id)
gh project item-edit --id "$item" --project-id PVT_kwHOBODxms4BuPN9 \
  --field-id PVTSSF_lAHOBODxms4BuPN9zhsUqDI --single-select-option-id 47fc9ee4   # In Progress
```

## 1-2. 프로젝트 카드 (앱별 정보)

- `apps/<name>/PROJECT.md`에 그 앱의 **현재 상태**를 적는다 (템플릿: `docs/templates/PROJECT.md`).
  - 한 줄 소개, 상태(기획/개발/운영/중단), 배포 URL, 사용 스택, 데이터 저장소, 주요 결정, 다음 할 일 이슈 링크
- 앱에 영향이 있는 PR은 같은 PR에서 이 파일을 갱신한다. 이후 대시보드(`apps/hq`)가 이 파일들을 모아 보여준다.

## 2. TDD (필수) → 상세: `.claude/skills/tdd`

- **Red**: 실패하는 테스트를 먼저 쓰고, 실제로 실패하는 것을 실행해서 확인한다.
- **Green**: 테스트를 통과시키는 최소한의 코드를 쓴다.
- **Refactor**: 테스트가 초록인 상태를 유지하며 정리한다.
- 버그 수정은 그 버그를 재현하는 테스트부터 쓴다.
- UI·영상처럼 단위 테스트가 어려운 것도 로직은 분리해서 테스트하고, 화면은 스크린샷/E2E로 확인한다.
- 테스트를 지우거나 `skip`해서 통과시키지 않는다.

## 3. 성능·보안 (필수) → 상세: `.claude/skills/perf-security-review`

구현이 초록이 되면 **성능 관점 리팩터링을 최소 한 번** 하고, 보안 체크리스트를 돈다.
무엇을 확인했고 무엇을 바꿨는지 PR 본문의 "성능·보안" 칸에 적는다. 바꿀 게 없었으면 그 이유를 적는다.

## 4. 커밋·PR 포맷

- 브랜치: `feat/…`, `fix/…`, `refactor/…`, `perf/…`, `chore/…`, `docs/…`, `test/…` (영어 kebab-case)
- 커밋: [Conventional Commits](https://www.conventionalcommits.org/) 형식, 요약은 한국어 가능
  - 예: `feat(web): 로그인 페이지 추가`, `perf(utils): slugify 입력 길이 상한`
  - scope는 `apps/`나 `packages/` 폴더 이름
- TDD 단계가 히스토리에 보이도록 커밋을 나눠도 좋다 (`test: …` → `feat: …` → `refactor: …`).
- PR 제목은 squash 커밋 메시지가 되므로 Conventional Commits 형식으로 쓴다.

## 5. 모노레포 구조

```
apps/<name>       결과물 (웹, 앱, 영상 …). 새로 만들 때는 .claude/skills/new-app 을 따른다
packages/<name>   공유 코드. 패키지 이름은 @mingdom/<name>
docs/decisions/   결정 기록 (ADR)
```

- 패키지 매니저는 **pnpm**만 쓴다. 빌드·테스트 오케스트레이션은 **Turborepo**.
- 모든 패키지는 `test`, `typecheck` 스크립트를 가진다 (빌드가 있으면 `build`도).
- TypeScript strict 모드를 끄지 않는다. 공통 설정은 `tsconfig.base.json`을 extends 한다.
- 새 의존성은 꼭 필요할 때만 추가하고, 유지보수되는지·다운로드 수·라이선스를 확인한다.

## 6. 명령어

```bash
pnpm install
pnpm test        # 전체 테스트
pnpm typecheck
pnpm build
pnpm format      # Prettier 자동 정렬
pnpm check       # format:check + typecheck + test + build. PR 올리기 전, 머지 전 필수
pnpm --filter @mingdom/<name> test   # 특정 패키지만
```

- Windows 애플리케이션 제어가 `turbo.exe`를 막으면(`spawn UNKNOWN`) 보안 설정은 건드리지 말고 **`bash scripts/check-local.sh`**로 같은 검사를 돌린다 (format:check → typecheck → test → build, 하나라도 실패하면 멈춤). PR 본문에 그렇게 검사했다고 적는다.
- 검사·커밋·PR·머지를 한 명령으로 이어 붙일 때는 **검사가 실패하면 뒤가 절대 실행되지 않게** 한다 (`bash scripts/check-local.sh && git commit ...`). 2026-12-03에 typecheck 실패를 못 보고 머지한 적이 있다(#95 → #96).

## 7. 비밀값

- 토큰, API 키, 비밀번호를 **코드·커밋·PR·로그·채팅에 절대 남기지 않는다.**
- 비밀값은 레포 밖 `%USERPROFILE%\.mingdom\secrets.env`에 사용자가 직접 넣는다. Claude는 그 파일의 값을 출력하지 않는다.
- 앱별로 필요하면 `.env.example`에 **키 이름만** 적고 실제 `.env`는 gitignore 한다.
- GitHub 인증은 `gh` CLI 로그인(Windows 자격 증명 관리자)에 저장돼 있다. 토큰을 따로 만들 필요 없다.

## 8. 환경

- Windows 11 데스크탑, 24시간 켜져 있다. 셸은 PowerShell.
- 폰에서 연 **클라우드 세션**(Linux 컨테이너)일 때도 있다. 그때는 ego 브라우저 대신 미리 설치된 Playwright로 화면을 확인하고, `*.workers.dev`는 프록시가 막아 배포 주소를 직접 못 연다. GitHub 제약은 1-1 참고.
- Node 26, pnpm 12, Git, GitHub CLI(`gh`) 설치됨.
- 원격 레포: https://github.com/supersfel/mingdom

## 8-0. 브라우저 (ego lite 우선)

- 웹을 열고 조작하는 일(로그인된 사이트 사용, 배포 확인, UI 스크린샷, 폼 입력)은 **ego-browser 스킬(ego lite)**을 기본으로 쓴다. 내장 브라우저는 ego가 안 될 때만.
  - 이유: 사용자의 로그인 상태를 그대로 쓸 수 있다.
- CLI: `ego-browser` (PowerShell에서 안 잡히면 PATH를 다시 읽는다). 스크립트는 scratchpad에 UTF-8 `.mjs`로 쓰고 `ego-browser nodejs -e "await import('file:///C:/.../round-01.mjs')"`로 실행한다.
- 사이트 로그인이 필요하면 `task.handOff()` 후 사용자에게 로그인을 부탁한다. 비밀번호·토큰은 Claude가 입력하지 않는다.
- 권한 부여(OAuth "Authorize", 약관 동의), 결제, 삭제 같은 클릭은 사용자가 채팅으로 허락한 경우에만 한다.

## 8-1. UI 기본 원칙 (사용자 선호)

- 톤: 차분하고 깔끔한 **모바일 금융앱 감성**. 큰 숫자와 짧은 문장, 넉넉한 여백, 둥근 카드, 하단 탭바.
- 애니메이션으로 사용자 경험을 살린다: 화면 전환, 카드 순차 등장, 숫자 카운트업, 누를 때 살짝 줄어드는 반응, 탭 인디케이터 이동.
  단 `prefers-reduced-motion`을 존중하고, 애니메이션 라이브러리는 지연 로딩해 첫 화면을 가볍게 한다.
- 모바일 우선(폰으로 본다), 다크 모드 지원, 터치 영역 넉넉하게, 문구는 친근한 존댓말("~했어요").
- **주 사용 기기: 갤럭시 Z 폴드8** (울트라 아님). 펼친 화면은 **가로로 넓은 4:3**(2448×1848)이고 가운데 세로선에서 접힌다. 커버 화면은 **10:16**(1248×1972).
  폭 600px 이상에서 여러 열로 배치해 넓은 화면을 채우고, 커버 화면에서도 깨지지 않아야 한다. UI 확인 스크린샷은 **940×705(펼침)**과 **475×751(커버)** 두 크기로 찍는다.
- **지시를 그대로 옮기지 말고 쓰는 사람 입장에서 설계한다** (사용자 지시 2026-12-03: "시키는 대로만 하지 말고 유저 입장에서 자연스럽고 예쁘고 편할지 고민해라, 웬만하면 자율적으로 진행"). 기능 하나를 만들 때마다 조작 횟수(가장 흔한 경우가 한 번에 끝나는가), 실수 복구(되돌리기, 거절 피드백), 속도(바쁠 때도 편한가), 연출(움직임, 소리, 진동), 폴드 펼침과 커버 두 화면을 스스로 따져서 정한다. 지시와 다르게 개선한 점은 보고에 한 줄로 적는다.
- **hq 하단 탭(GNB)은 홈·할 일·PR·프로젝트로 고정**이다. 새 서비스(여행, 릴스 같은 것)는 GNB에 탭을 더하지 않고 **프로젝트 탭 안의 프로젝트**로 넣는다 (사용자 지시 2026-12-07: "왜 자꾸 프로젝트 안이 아니라 gnb 영역에 만들어").
- 큰 화면 개편이나 새 게임 화면은 **구현 전에 시안 이미지를 먼저 보여주고** 사용자 확인을 받는다 (SVG로 그려 ego로 PNG 렌더링).
- 특정 회사의 로고, 브랜드명, 전용 폰트, 고유 색상은 베끼지 않는다. 글꼴은 Pretendard(무료) 기본.

### 색과 대비 (절대 규칙, 사용자 지시 2026-12-03)

**어떤 화면, 어떤 테마(라이트·다크), 어떤 크기에서도 글자가 배경에 묻혀 안 보이면 안 된다.** (예: 다크 모드에서 밝은 칩 위 흰 글자)

- 모든 글자는 WCAG AA 대비를 넘는다: 본문 **4.5:1**, 큰 글자(24px+, 굵은 18.66px+) **3:1**.
- 색은 **토큰으로만** 쓰고, 글자용과 채움용을 나눈다.
  - 글자: `--text`, `--sub`, `--<색>-text`. 진한 채움 위 글자: `--on-<채움>` (예: `--on-accent`, `--on-text`)
  - 채움(배경·막대·아이콘): `--primary`, `--accent`, `--green` 등. **채움 색과 `--faint`는 `color:`에 쓰지 않는다.**
- 다크 모드는 토큰만 바꿔서 한다. 사용자가 **자동·라이트·다크를 고를 수 있게** 하는 게 기본이다 (사용자 지시 2026-12-03): 다크 토큰은 `:root[data-theme='dark']`에 두고, `<head>`의 작은 부트 스크립트가 저장된 선택(없으면 폰 설정)을 첫 화면 전에 적용한다. 참고: hq의 `public/theme-boot.js`, `src/web/theme.ts`, 헤더 `ThemeButton`. 선택 UI가 아직 없는 앱은 `@media (prefers-color-scheme: dark)`도 된다. 테마 따라 뒤집히는 배경(`var(--text)` 등) 위 글자도 같이 뒤집히는 토큰을 쓴다. `color: #fff` 같은 고정색은 배경도 고정색일 때만 쓴다.
- `button`, `input` 등 폼 요소는 리셋에서 `color: inherit`를 준다 (브라우저 기본 글자색이 다크에서 흰색이 되는 것 방지).
- `index.html`에 `<meta name="color-scheme" content="light dark" />`를 넣는다 (브라우저 강제 다크가 색을 망치지 않게).
- 그라디언트·무늬 위 글자는 단단한 받침(pill 배경)을 깐다. `text-shadow`로 때우지 않는다.
- 검사: 앱마다 `colors.test.ts`(토큰 대비 단위 테스트)를 두고, 화면을 바꾸면 **`.claude/skills/ui-check`**로 라이트·다크 × 펼침·커버를 자동 검사해 **미달 0개**를 확인한다.
- 참고 구현: `apps/hq/src/web` (`styles.css`의 디자인 토큰, `ui.tsx`의 공용 컴포넌트).

## 8-2. 릴스

- 릴스 주제·대본·영상 모양을 다룰 때는 **`.claude/skills/reels-style`**을 먼저 읽는다. 사용자 피드백은 날짜와 함께 그 스킬에 쌓는다.

## 9. 비용: 기본은 전부 무료

- 호스팅, DB, 외부 API 모두 **무료 플랜만** 쓴다. 신용카드 등록이 필요한 서비스는 쓰지 않는다.
- 유료가 필요해 보이면 멈추고 사용자에게 묻는다 (무료 대안과 비교해서). 상업화 단계에서 사용자가 결정한다.
- 무료 한도(요청 수, 저장 용량, 휴면 정지 등)를 `PROJECT.md`와 결정 기록에 적어둔다.
- 기본 선택:
  - 개인용 도구(대시보드 등): **Cloudflare Workers(정적 자산 포함)**로 배포하고 **GitHub 로그인(사용자 계정만 허용)**으로 보호. 폰, 노트북 어디서든 접속 (ADR 0004)
  - 폰에서는 **설치형 웹앱(PWA)**으로 쓴다. 별도 네이티브 앱은 꼭 필요할 때만
  - 공개 웹: **Cloudflare Pages / Workers** (무료, 휴면 없음)
  - DB: **Cloudflare D1**(SQLite) 우선, Postgres가 꼭 필요하면 Neon 무료 플랜
  - 데이터가 GitHub에 이미 있으면(이슈, PR, 파일) DB를 만들지 않고 GitHub API를 쓴다
