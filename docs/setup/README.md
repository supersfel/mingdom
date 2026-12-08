# 내 것으로 세팅하기: 폰으로 시키면 Claude가 만들고 배포 → 슈퍼앱으로 확인

이 레포(mingdom)를 베이스로, 다른 사람도 같은 환경을 갖게 하는 안내서.

**핵심은 두 가지다.** 무슨 프로젝트를 하든 그대로 쓰인다.

1. **슈퍼앱** (`apps/hq`): 폰에 설치하는 대시보드 앱. 진행 중인 일과 PR, 프로젝트별 상태, 배포된 앱 아이콘을 보여 주고, 알림을 받는다.
2. **자동 개발·배포 시스템**: 지시하면 Claude가 이슈 → 브랜치 → TDD → PR → 셀프리뷰 → 머지까지 한다. 머지하면 GitHub Actions가 바뀐 앱만 Cloudflare에 배포한다.

릴스·여행·붕어빵 같은 프로젝트는 원래 주인의 예시다. 지워도 되고 남겨도 된다 (3단계에서 고른다).

비용은 0원이다. GitHub 공개 레포, Cloudflare Workers·D1 무료 플랜, Claude 구독만 쓴다. 카드 등록이 필요한 단계는 없다.

---

## 1단계. 사람이 먼저 할 일 (약 30분)

순서대로 한다. ☐는 체크용이다.

### 계정

- ☐ **GitHub 계정**
- ☐ **Cloudflare 계정** (무료, 카드 등록 안 함): https://dash.cloudflare.com/sign-up
- ☐ **Claude 유료 구독** (Pro 이상, Claude Code를 쓸 수 있어야 함)

### PC (24시간 켜 둘 Windows PC 권장)

- ☐ **Claude 데스크톱 앱** 설치 → 로그인 → Code 탭 사용 가능 확인
- ☐ PC가 절전으로 잠들지 않게 설정 (설정 → 전원 → 절전 "안 함"). 예약 작업과 원격 지시는 PC가 켜져 있어야 돈다.
- ☐ (선택) **ego lite 브라우저**: 내 로그인 상태로 Claude가 웹 작업을 할 때 쓴다. 없으면 Claude 앱 내장 브라우저를 쓴다.

### 폰

- ☐ 폰에 **Claude 앱** 설치 → 같은 계정 로그인. PC 세션에 원격으로 지시할 때 쓴다(Remote Control).

### 레포 만들기

- ☐ GitHub에서 이 레포를 **Use this template** 또는 **Fork**로 내 계정에 복사한다. 이름은 자유. 이 문서에서는 `<내레포>`라고 부른다.
- ☐ 레포를 **Public**으로 둔다. Actions 무료 시간이 무제한이 된다. 비밀값은 코드에 없다.

> 비밀값(토큰·비밀번호)은 **절대 채팅에 붙여넣지 않는다.** Claude가 필요한 순간에 "어디에 직접 넣으세요"라고 안내한다.
> 실수로 붙여넣었다면 그 토큰은 바로 폐기하고 새로 만든다.

---

## 2단계. Claude에게 붙여넣을 프롬프트

PC Claude 앱의 Code 탭에서 **새 세션**을 연다. 폴더는 아무 데나 괜찮다(Claude가 `C:\dev\<내레포>`로 받는다). 아래 상자 안의 내용을 통째로 붙여넣는다. `<…>`만 내 값으로 바꾼다.

```text
너는 지금부터 내 개인 개발팀이야. 나는 폰에서 지시만 하고, 개발·테스트·PR·리뷰·머지·배포는 네가 혼자 끝까지 해.
베이스는 내 GitHub 레포 https://github.com/<내GitHub아이디>/<내레포> 야 (supersfel/mingdom을 복사한 것).
핵심은 두 가지야: (1) 내가 시킨 프로젝트들을 한눈에 보고 확인하는 슈퍼앱(apps/hq), (2) 머지하면 자동 배포되는 시스템.

내 정보:
- GitHub 아이디: <내GitHub아이디>
- 부를 이름: <내이름>
- 주로 쓰는 폰과 화면 크기: <예: 갤럭시 Z 폴드8 / 아이폰 16 / 일반 안드로이드>
- 원래 예시 프로젝트(apps/reels, apps/bungeoppang, packages/trips와 hq의 릴스·여행 화면): <지운다 | 남긴다>

아래를 순서대로 해. 사람이 해야 하는 단계(로그인, 권한 승인, 비밀값 입력)에 오면 멈추고, 내가 폰에서도 따라 할 수 있게 짧게 안내한 뒤 "했어"를 기다려.
비밀값은 절대 채팅으로 받지 말고, 출력하지도 말고, 커밋하지도 마. 돈이 드는 선택이 나오면 멈추고 물어봐.

1) 도구 설치 (winget): Git, Node.js(.nvmrc 버전), GitHub CLI. 그다음 pnpm(package.json의 packageManager 버전).
   - gh auth login --web 을 띄우고 기기 코드와 https://github.com/login/device 를 알려 줘 (내가 폰에서 승인).
   - 범위는 repo, workflow, project가 필요해: gh auth refresh -s project,workflow
2) 레포를 C:\dev\<내레포> 로 clone, pnpm install, `pnpm check`(막히면 `bash scripts/check-local.sh`)가 통과하는지 확인.
3) 원래 주인의 개인 값을 내 값으로 전부 바꿔. docs/setup/README.md의 "바꿔야 하는 값" 표를 기준으로,
   `git grep -n "supersfel\|mingdom\|PVT_kwHOBODxms4BuPN9\|03a1b538f8268e25e144280a63edb4d2\|Ov23li\|폴드"`로 하나도 안 남았는지 확인.
   예시 프로젝트를 "지운다"면 apps/reels, apps/bungeoppang, packages/trips, .claude/skills/reels-*, hq의 릴스·여행 화면·API·테스트를 정리하고,
   hq는 홈·할 일·PR·프로젝트 4탭만 남겨. 원래 이슈 기록, 결정 기록, PROJECT.md 내용 중 원래 주인 얘기는 지우고 템플릿만 남겨.
   CLAUDE.md는 내 이름·폰·화면 크기에 맞게 고치되, 작업 규칙(흐름, TDD, 성능·보안, 대비, 비용 0원, 비밀값)은 그대로 둬.
4) GitHub 세팅 (gh로):
   - 레이블 만들기: type:feat/fix/refactor/perf/chore/docs, priority:high/normal/low, area:repo, blocked, status:todo, status:progress, 앱마다 app:<이름>
   - Projects 보드 만들기 (이름 = 레포 이름), Status 필드에 Todo / In Progress / Done.
     프로젝트 id, Status 필드 id, 옵션 id를 읽어서 scripts/flow/lib.sh, CLAUDE.md 1-1, 관련 스킬에 넣어.
   - 보드의 기본 워크플로(닫힌 이슈·머지된 PR → Done, 추가된 항목 → Todo)가 켜져 있는지 확인하고, 꺼져 있으면 켜는 곳을 안내해.
   - 머지는 scripts/flow/ship.sh가 CI를 기다린 뒤 squash로 하고 브랜치도 지운다 (원본은 브랜치 보호 없이 이걸로 지킴). 원하면 main 브랜치 보호(CI 필수)도 켜 줘.
5) Cloudflare 세팅:
   - `pnpm exec wrangler login` (승인 화면은 내가 누를게, 누르기 전에 물어봐) → `wrangler whoami`로 계정 id 확인 → deploy.yml의 CLOUDFLARE_ACCOUNT_ID에 넣기
   - workers.dev 서브도메인이 없으면 만드는 곳 안내
   - hq 첫 배포(apps/hq에서 CI=1 pnpm run deploy) → 주소 확인 → PROJECT.md url 갱신
   - SESSION_SECRET은 네가 랜덤으로 만들어 화면에 출력하지 말고 바로 `wrangler secret put`으로 넣어
6) hq 로그인 (GitHub OAuth App):
   - https://github.com/settings/applications/new 에 등록할 값(이름, Homepage = hq 주소, Callback = <hq 주소>/auth/callback)을 알려 주고 내가 등록
   - Client ID(공개값)는 wrangler.jsonc GITHUB_CLIENT_ID에, ALLOWED_LOGIN에는 내 GitHub 아이디, HQ_REPO에는 내 레포
   - Client Secret은 내가 Cloudflare 대시보드 Worker 설정 → Variables and Secrets에 Secret 타입, 이름 GITHUB_CLIENT_SECRET으로 직접 넣어
     (Generate 후 복사 아이콘으로 복사, Client ID 줄은 건드리지 말 것)
   - 확인: `wrangler secret list`로 이름만, 브라우저로 로그인 → 대시보드가 뜨는지
7) 자동 배포 (GitHub Actions):
   - 내가 Cloudflare API 토큰을 만들어 레포 secret CLOUDFLARE_API_TOKEN으로 넣게 안내해
     (dash.cloudflare.com/profile/api-tokens → "Edit Cloudflare Workers" 템플릿, D1 편집 권한 포함)
   - (선택) 보드 자동 이동용 레포 secret PROJECT_TOKEN: classic PAT, 범위 project + repo. 폰 클라우드 세션에서 일할 때 필요
   - `gh secret list`로 이름만 확인하고 `gh workflow run deploy.yml`로 시험 배포 → 성공 확인
8) 폰 설치: hq 주소를 폰 브라우저로 열고 "홈 화면에 추가/앱 설치" → 🔔 눌러 알림 허용 (내가 함). 알림이 오는지 시험해.
9) Claude 쪽 설정:
   - 프로젝트 .claude/settings.json의 hook(매 메시지 접수 안내)이 도는지 확인
   - 이 PC 세션을 폰에서 이어 쓰게 Remote Control을 켜 줘
   - 예약 작업을 만들면 (예: 매일 자동 실행) 권한 확인 창에서 멈추지 않게, 만들 때 나에게
     "예약 작업 → Edit → 권한 모드"를 직접 바꾸라고 꼭 안내해 (네가 바꿀 수 없는 설정이야)
10) 마무리: 시험 이슈 하나("hello: hq 홈에 내 이름 인사")를 실제 흐름(scripts/flow/start.sh → ship.sh)으로 끝까지 돌려서
   이슈 생성 → 보드 In Progress → PR → CI → 머지 → 자동 배포 → 보드 Done → 폰 hq에서 보임 까지 확인해.
   docs/setup/README.md의 "끝났는지 확인" 체크리스트를 전부 채운 결과를 짧게 보고해.

이후 규칙: CLAUDE.md와 .claude/skills가 너의 일하는 방식이야. 매 요청은 이슈로 접수하고, scripts/flow 명령으로만 흐름을 돌려.
새 프로젝트는 .claude/skills/new-app으로 apps/<이름>에 만들고, PROJECT.md를 채우면 슈퍼앱 프로젝트 탭에 자동으로 나와.
```

---

## 바꿔야 하는 값 (원래 주인 것 → 내 것)

| 값                                                    | 어디에 있나                                                                                                           | 바꿀 것                                                  |
| ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| GitHub 아이디 `supersfel`                             | `scripts/flow/lib.sh` OWNER, `CLAUDE.md`, 스킬들, `apps/hq/wrangler.jsonc` ALLOWED_LOGIN·HQ_REPO, hq 서버 코드·테스트 | 내 아이디                                                |
| 레포 이름 `mingdom`                                   | 위와 같음 + 패키지 이름 `@mingdom/*`, Worker 이름 `mingdom-hq`, D1 이름                                               | 내 레포 이름 (패키지 접두사는 그대로 둬도 동작함)        |
| 보드 id `PVT_kwHOBODxms4BuPN9`, Status 필드·옵션 id   | `scripts/flow/lib.sh`, `CLAUDE.md` 1-1                                                                                | 새 보드에서 읽은 값                                      |
| Cloudflare 계정 id `03a1b538…`                        | `.github/workflows/deploy.yml`                                                                                        | `wrangler whoami` 값                                     |
| OAuth Client ID `Ov23li…`                             | `apps/hq/wrangler.jsonc`                                                                                              | 새 OAuth App 값                                          |
| 배포 주소 `*.supersfel.workers.dev`                   | 각 `PROJECT.md` url, `CLAUDE.md`, deploy 스킬                                                                         | 내 workers.dev 주소                                      |
| 기기 "갤럭시 Z 폴드8", 스크린샷 크기 940×705·475×751  | `CLAUDE.md` 8-1, `ui-check`·`polish-loop` 스킬                                                                        | 내 폰 (예: 아이폰 393×852)                               |
| 사용자 이름 "민규", 날짜가 적힌 사용자 지시           | `CLAUDE.md`                                                                                                           | 내 이름. 날짜 지시는 규칙만 남기고 날짜·인용은 지워도 됨 |
| 비밀값 파일 경로 `%USERPROFILE%\.mingdom\secrets.env` | `CLAUDE.md` 7                                                                                                         | `%USERPROFILE%\.<내레포>\secrets.env`                    |

## 비밀값 (전부 사람이 직접 넣는다)

| 이름                   | 넣는 곳                      | 만드는 법                                                                   |
| ---------------------- | ---------------------------- | --------------------------------------------------------------------------- |
| `GITHUB_CLIENT_SECRET` | Cloudflare Worker(hq) Secret | OAuth App 페이지 → Generate a new client secret                             |
| `SESSION_SECRET`       | Cloudflare Worker(hq) Secret | Claude가 랜덤 생성해 바로 넣음 (사람 안 봄)                                 |
| `CLOUDFLARE_API_TOKEN` | GitHub 레포 Actions secret   | Cloudflare → API Tokens → "Edit Cloudflare Workers"                         |
| `PROJECT_TOKEN` (선택) | GitHub 레포 Actions secret   | GitHub → Settings → Developer settings → Tokens (classic), `project`+`repo` |

웹 푸시 알림 키(VAPID)는 hq가 첫 사용 때 스스로 만들어 D1에 저장한다. 넣을 것이 없다.

## 들어 있는 것 (Claude가 따르는 장치)

| 장치        | 파일                                                                                              | 하는 일                                                                                                            |
| ----------- | ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| 작업 규칙   | `CLAUDE.md`                                                                                       | 자율 진행, 언제만 묻는지, TDD, 성능·보안, 커밋·PR 형식, UI·대비 규칙, 비용 0원, 비밀값                             |
| 흐름 명령   | `scripts/flow/start.sh` · `status.sh` · `ship.sh` · `board.sh`                                    | 이슈·보드 → 검사 → PR → 셀프리뷰 → CI → 머지 → 배포 확인 → 보드 정리를 한 명령으로                                 |
| 접수 hook   | `.claude/hooks/intake-reminder.mjs` (+ `.claude/settings.json`)                                   | 메시지마다 "이슈부터" 순서를 다시 알려 줌                                                                          |
| 스킬        | `.claude/skills/`                                                                                 | dev-flow, intake, tdd, perf-security-review, ui-check, deploy, new-app, polish-loop (+ 예시용 reels-*)             |
| CI          | `.github/workflows/ci.yml`                                                                        | PR마다 `pnpm check` (format·typecheck·test·build)                                                                  |
| 자동 배포   | `.github/workflows/deploy.yml` + `scripts/deploy-targets.mjs`                                     | main 머지 시 바뀐 앱만 Cloudflare Workers로                                                                        |
| 보드 동기화 | `.github/workflows/board.yml`                                                                     | `status:*` 레이블 → 보드 칸 이동 (폰 클라우드 세션용)                                                              |
| 템플릿      | `.github/pull_request_template.md`, `.github/ISSUE_TEMPLATE/task.md`, `docs/templates/PROJECT.md` | PR·이슈·프로젝트 카드 형식                                                                                         |
| 슈퍼앱      | `apps/hq`                                                                                         | GitHub 로그인(내 계정만), 홈·할 일·PR·프로젝트 탭, PWA 설치, 웹 푸시, 다크 모드, 각 앱 `PROJECT.md`를 모아 보여 줌 |
| 결정 기록   | `docs/decisions/`                                                                                 | 왜 이 스택인지 (모노레포, 무료 호스팅, Cloudflare·PWA)                                                             |

## 끝났는지 확인 (전부 ☑여야 한다)

- ☐ `gh auth status` 로그인됨, `project` 범위 있음
- ☐ `pnpm check` 통과
- ☐ `git grep`으로 원래 주인 값(`supersfel`, 원래 보드·계정·OAuth id) 0개
- ☐ 레이블·보드(Todo/In Progress/Done) 있음, `scripts/flow/lib.sh` id가 새 보드 것
- ☐ (선택) main 브랜치 보호(CI 필수)
- ☐ `gh secret list`에 `CLOUDFLARE_API_TOKEN` (선택: `PROJECT_TOKEN`)
- ☐ `wrangler secret list`(hq)에 `GITHUB_CLIENT_SECRET`, `SESSION_SECRET`
- ☐ hq 주소에서 로그인 → 대시보드, 로그인 안 하면 `/api/overview`가 401, 다른 GitHub 계정은 거절
- ☐ 폰에 hq 설치됨, 🔔 알림 허용, 시험 알림 받음
- ☐ 시험 이슈가 이슈 → In Progress → PR → CI → 머지 → Deploy 성공 → Done 으로 끝까지 감, 폰 hq에 바뀐 화면이 보임
- ☐ 폰 Claude 앱에서 PC 세션에 지시가 들어감 (Remote Control)
- ☐ 예약 작업을 쓴다면: 권한 모드를 바꾼 뒤 Run now 한 번 → 권한 창 없이 끝남

## 자주 막히는 곳

- **예약 작업이 아무것도 안 만든다**: 대부분 권한 확인 창에서 멈춘 것이다. 예약 작업 → Edit → 권한 모드를 바꾼다. 이 설정은 Claude가 대신 바꿀 수 없다.
- **사용량 한도**: 한도에 걸린 시간의 예약 실행은 실패한다. 다음 실행부터 다시 돈다.
- **Windows가 `turbo.exe`를 막음**(`spawn UNKNOWN`): 보안 설정은 건드리지 말고 `bash scripts/check-local.sh`로 같은 검사를 한다.
- **로그인 후 500**: `SESSION_SECRET`을 넣은 직후 1~2분은 그럴 수 있다. 계속되면 `wrangler tail`로 원인을 본다 (`incorrect_client_credentials`면 Client Secret을 다시 발급해 넣는다).
- **대시보드에서 바꾼 Worker 변수가 되돌아감**: 공개값은 항상 `wrangler.jsonc`에서 고친다.
- **폰 클라우드 세션**(claude.ai/code)에서는 보드를 직접 못 옮긴다: `PROJECT_TOKEN`을 넣어 두면 레이블로 옮겨진다.
