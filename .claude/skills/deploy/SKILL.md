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

1. **Cloudflare 로그인 연결**: 사용자가 PC 앞에 있을 때 `pnpm --filter hq exec wrangler login` 실행 → **브라우저에서 허용 클릭**.
   - 확인: `pnpm --filter hq exec wrangler whoami`
2. 첫 배포로 주소 확인: `pnpm --filter hq deploy` → `https://mingdom-hq.<서브도메인>.workers.dev`
   - 처음 배포 시 workers.dev 서브도메인 등록을 물으면 계정 이름 기반으로 정한다.
3. **GitHub OAuth App 생성** (폰에서도 가능): https://github.com/settings/applications/new
   - Application name: `mingdom HQ`
   - Homepage URL: `https://mingdom-hq.<서브도메인>.workers.dev`
   - Authorization callback URL: `https://mingdom-hq.<서브도메인>.workers.dev/auth/callback`
   - 생성 후 **Client ID**(공개값)를 사용자에게 받아 `wrangler.jsonc`의 `GITHUB_CLIENT_ID`에 PR로 넣는다.
   - **Generate a new client secret**은 사용자가 누르고, 값은 다음 단계에서 직접 입력한다.
4. 비밀값 등록
   - `SESSION_SECRET`: Claude가 생성해서 화면에 출력하지 않고 바로 넣는다.
     ```bash
     node -e "process.stdout.write(require('crypto').randomBytes(32).toString('base64url'))" \
       | pnpm --filter hq exec wrangler secret put SESSION_SECRET
     ```
   - **`GITHUB_CLIENT_SECRET`**: Terminal 탭에서 `pnpm --filter hq exec wrangler secret put GITHUB_CLIENT_SECRET`를 띄우고, 사용자가 프롬프트에 직접 붙여넣는다.
5. 다시 배포하고 폰과 노트북에서 로그인 확인.

## 로컬에서 Workers 환경으로 확인

```bash
# apps/hq/.dev.vars (gitignore됨): SESSION_SECRET=<랜덤>, GITHUB_CLIENT_SECRET=<아무 값>
pnpm --filter hq dev:worker   # http://127.0.0.1:8787
```

## 주의

- 토큰과 비밀값을 커밋, 로그, PR, 채팅에 남기지 않는다.
- 배포 삭제나 Workers 이름 변경은 되돌리기 어려우니 사용자에게 먼저 묻는다.
- 무료 한도: Workers 무료 플랜 하루 10만 요청. 개인 대시보드는 한참 아래다.
