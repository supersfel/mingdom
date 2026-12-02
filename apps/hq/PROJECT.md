---
name: 관리 대시보드
status: 운영 # 기획 | 개발 | 운영 | 중단
url: https://mingdom-hq.supersfel.workers.dev
---

# hq

mingdom의 할 일, PR, 프로젝트 현황을 폰에서 한눈에 보는 대시보드.

## 현황

- 상태: 운영 (Cloudflare Workers)
- 배포: https://mingdom-hq.supersfel.workers.dev (Cloudflare Workers 무료, 정적 자산 포함). OAuth App: github.com/settings/applications/4074843
- 스택: Vite + React + Motion, API는 Hono (로컬은 Node, 배포는 Cloudflare Workers)
- 로그인: GitHub OAuth, supersfel 계정만 허용. 로그인 사용자의 토큰을 암호화 쿠키에 보관 (서버에 장기 토큰 없음)
- 데이터 저장소: 없음. GitHub GraphQL API와 `apps/*/PROJECT.md`를 그대로 읽음 (서버에서 30초 캐시)
- 무료 한도 메모: GitHub API 5,000 요청/시간(30초 캐시로 시간당 최대 120), Workers 무료 하루 10만 요청

## 화면

- 홈: 이번 주 진행률, 진행 중 / 할 일 / 열린 PR / 이번 주 머지, 최근 활동
- 할 일: 진행 중 / 할 일 / 완료 필터
- PR: 최근 PR과 상태, 변경 줄 수
- 프로젝트: 이 파일 같은 `PROJECT.md` 카드

새 탭은 `src/web/tabs.tsx`에 화면 하나를 추가하면 된다.

## 실행

```powershell
pnpm --filter hq build
pnpm --filter hq start   # http://127.0.0.1:8787
pnpm --filter hq dev     # 개발 모드 (http://127.0.0.1:5173)
pnpm --filter hq dev:worker   # Workers 환경으로 로컬 확인
pnpm --filter hq deploy  # Cloudflare 배포 (.claude/skills/deploy)
```

GitHub 토큰은 `GITHUB_TOKEN` 환경 변수, 없으면 `gh auth token`을 서버에서만 사용한다.

## 주요 결정

- 2026-12-02: Next.js 대신 Vite + Hono. 배포 대상이 Cloudflare이고 서버가 API 하나뿐이라 가볍게 감 (ADR 0003)

## 다음 할 일

- 칸반 드래그 앤 드롭, 할 일 바로 추가 (#11)
- 설치형 웹앱(PWA)과 완료 알림 (#12)
- 진행 상태를 GitHub Projects 보드와 연동
