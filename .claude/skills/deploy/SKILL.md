---
name: deploy
description: mingdom 앱의 Cloudflare Workers 배포. 머지하면 GitHub Actions가 바뀐 앱만 자동 배포하므로, 배포 결과를 확인하거나 실패를 고칠 때, 손으로 배포해야 할 때, 새 앱의 첫 배포 환경(로그인, GitHub OAuth App, 비밀값, 자동 배포 토큰)을 세팅할 때 사용한다.
---

# deploy: Cloudflare 무료 배포

비용 0원 원칙(CLAUDE.md 9번)을 지킨다. 카드 등록이 필요한 화면이 나오면 멈추고 사용자에게 묻는다.

## 매번 배포: 자동 (GitHub Actions)

`main`에 머지되면 `.github/workflows/deploy.yml`이 **바뀐 앱만** 배포한다. Claude가 손으로 배포하지 않는다.

- 바뀐 앱 고르기: `scripts/deploy-targets.mjs` (`@mingdom/utils`의 `deployTargets`). `apps/<앱>/`이 바뀐 앱만,
  `packages/`·`pnpm-lock.yaml`·`tsconfig.base.json` 등 공유 파일이 바뀌면 전부. 문서·규칙만 바뀌면 배포 없음.
  배포 대상은 `wrangler.jsonc`와 `deploy` 스크립트가 있는 앱 (새 앱도 자동으로 포함).
- 배포 전에 `pnpm check`를 다시 돌린다. 실패하면 배포하지 않는다.
- 전체 다시 배포: Actions 탭 → Deploy → Run workflow (`gh workflow run deploy.yml`).
- 머지 후 확인: `gh run list --workflow deploy.yml --limit 1` → `gh run watch <id> --exit-status`. 실패하면 로그(`gh run view <id> --log-failed`)를 보고 고친다.
- 필요한 비밀값: 레포 secret `CLOUDFLARE_API_TOKEN` (아래 "자동 배포 토큰"). 없으면 job이 실패하지 않고 건너뛴다(notice).

손으로 배포 (토큰이 없거나 Actions가 막혔을 때만):

```bash
git switch main && git pull --ff-only
pnpm check
cd apps/<앱> && CI=1 pnpm run deploy     # vite build && wrangler deploy
```

배포 후 확인:

- `https://mingdom-hq.<계정 서브도메인>.workers.dev/` 가 로그인 화면 또는 대시보드를 보여주는지
- `/api/overview` 가 로그인 없이 401인지
- `apps/hq/PROJECT.md`의 `url:`이 실제 주소와 같은지 (다르면 PR로 고친다)

## 처음 한 번 세팅 (사용자 도움 필요)

사용자가 직접 해야 하는 단계는 **굵게** 표시. 비밀값은 Claude가 보거나 채팅으로 받지 않는다.

hq는 2026-12-02에 세팅을 끝냈다: `https://mingdom-hq.supersfel.workers.dev`, OAuth App `github.com/settings/applications/4074843`.
새 앱을 세팅할 때는 아래 순서를 따르고, 브라우저 단계는 ego-browser(ego lite)로 한다. 사용자가 ego lite에서 GitHub와 Cloudflare에 로그인돼 있어야 한다.

1. **Cloudflare 로그인 연결**: `pnpm exec wrangler login --browser=false`를 백그라운드로 띄우고, 출력된 URL을 ego lite로 연다.
   - 승인 화면의 **Authorize**는 사용자가 채팅으로 허락했을 때만 누른다.
   - 확인: `pnpm exec wrangler whoami`
   - 이 로그인은 Claude의 Bash 환경에만 저장된다. 사용자 Terminal 탭의 wrangler는 다시 로그인을 요구하니, Terminal 탭으로 비밀값을 받는 방법은 쓰지 않는다.
2. 첫 배포로 주소 확인: `CI=1 pnpm run deploy` (apps/<앱> 안에서) → `https://<이름>.supersfel.workers.dev`
3. `SESSION_SECRET`: Claude가 생성해서 화면에 출력하지 않고 바로 넣는다. 넣은 직후 1~2분은 500이 날 수 있다.
   ```bash
   node -e "process.stdout.write(require('crypto').randomBytes(48).toString('base64url'))" \
     | pnpm exec wrangler secret put SESSION_SECRET
   ```
4. **GitHub OAuth App 생성**: ego lite에서 https://github.com/settings/applications/new 에 폼을 채워 등록한다 (사용자 허락 후).
   - Homepage URL: 배포 주소, callback URL: `<배포 주소>/auth/callback`
   - Client ID(공개값)는 페이지에서 읽어 `wrangler.jsonc`의 `GITHUB_CLIENT_ID`에 PR로 넣고 다시 배포한다.
5. **`GITHUB_CLIENT_SECRET`은 사용자가 직접 넣는다** (Claude는 값을 보지 않는다).
   - ego lite에 GitHub 앱 페이지와 Cloudflare Worker 설정 페이지(`dash.cloudflare.com/<계정>/workers/services/view/<이름>/production/settings`)를 열고 `handOff()`.
   - 안내 문구에 꼭 넣을 것: **Generate 후 복사 아이콘으로 복사**, **Type이 Secret이고 이름이 `GITHUB_CLIENT_SECRET`인 줄**에 넣기, `GITHUB_CLIENT_ID` 줄은 건드리지 않기.
     실제로 한 번은 값이 잘못 복사됐고, 한 번은 Client ID 칸에 들어가 secret이 노출돼 새로 발급했다.
   - 확인: `wrangler secret list`로 이름만 보고, ego lite로 `/auth/login` → 대시보드가 뜨는지 본다.
   - 실패하면 `wrangler tail`을 켜고 다시 시도한다. 콜백은 `auth callback failed: ...`로 원인(예: `incorrect_client_credentials`)을 남긴다.
6. `PROJECT.md`의 `url`, 상태를 갱신하고 이슈를 닫는다.

### 자동 배포 토큰 (한 번만, 사용자가 직접)

> **2026-12-03 등록 완료.** 수동 실행 Deploy(run 47054993772)로 bungeoppang·hq·trip 배포 성공 확인. 이제 머지하면 자동 배포되고 `ship.sh`는 Actions 결과를 기다린다. 토큰이 만료·삭제되면 아래 절차를 다시 안내한다. 비밀값 입력은 Claude가 하지 않는다(사용자 직접).

1. **Cloudflare 토큰 만들기**: https://dash.cloudflare.com/profile/api-tokens → Create Token → 템플릿 **"Edit Cloudflare Workers"** → Use template.
   Account Resources는 내 계정, Zone Resources는 All zones(또는 없음) → Continue → Create Token → **복사** (한 번만 보임).
2. **GitHub에 넣기**: https://github.com/supersfel/mingdom/settings/secrets/actions/new
   이름 `CLOUDFLARE_API_TOKEN`, 값에 붙여넣기 → Add secret.
3. Claude 확인: `gh secret list`로 **이름만** 확인하고 `gh workflow run deploy.yml`로 시험 배포.
   계정 ID(`CLOUDFLARE_ACCOUNT_ID`)는 비밀이 아니라 워크플로에 적혀 있다.

주의: 대시보드에서 `vars`를 고쳐도 다음 `wrangler deploy`가 `wrangler.jsonc` 값으로 되돌린다. 공개값은 항상 `wrangler.jsonc`에서 관리한다.

## 로컬에서 Workers 환경으로 확인

```bash
# apps/hq/.dev.vars (gitignore됨): SESSION_SECRET=<랜덤>, GITHUB_CLIENT_SECRET=<아무 값>
pnpm --filter hq dev:worker   # http://127.0.0.1:8787
```

## 주의

- 토큰과 비밀값을 커밋, 로그, PR, 채팅에 남기지 않는다.
- 배포 삭제나 Workers 이름 변경은 되돌리기 어려우니 사용자에게 먼저 묻는다.
- 무료 한도: Workers 무료 플랜 하루 10만 요청. 개인 대시보드는 한참 아래다.
