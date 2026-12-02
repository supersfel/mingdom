---
name: deploy
description: mingdom 앱을 Cloudflare Workers(정적 자산 포함)에 무료로 배포하거나, 처음 배포 환경(로그인, GitHub OAuth App, 비밀값)을 세팅할 때 사용한다. 현재 대상은 apps/hq 대시보드.
---

# deploy: Cloudflare 무료 배포

비용 0원 원칙(CLAUDE.md 9번)을 지킨다. 카드 등록이 필요한 화면이 나오면 멈추고 사용자에게 묻는다.

## 매번 배포 (세팅이 끝난 뒤)

`main`에 머지된 뒤 배포한다.

```bash
git switch main && git pull --ff-only
pnpm check
pnpm --filter hq deploy     # vite build && wrangler deploy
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
