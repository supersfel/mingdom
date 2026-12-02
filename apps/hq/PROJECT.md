---
name: 관리 대시보드
status: 개발 # 기획 | 개발 | 운영 | 중단
url:
---

# hq

mingdom의 할 일, PR, 프로젝트 현황을 폰에서 한눈에 보는 대시보드.

## 현황

- 상태: 개발 (로컬 실행)
- 배포: 없음. Cloudflare Pages + Workers, GitHub 로그인 보호로 무료 배포 예정 (ADR 0004, #8)
- 스택: Vite + React + Motion(애니메이션), API는 Hono (Node 로컬 실행, 이후 Cloudflare Workers)
- 데이터 저장소: 없음. GitHub GraphQL API와 `apps/*/PROJECT.md`를 그대로 읽음 (서버에서 30초 캐시)
- 무료 한도 메모: GitHub API 5,000 요청/시간. 30초 캐시로 시간당 최대 120 요청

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
```

GitHub 토큰은 `GITHUB_TOKEN` 환경 변수, 없으면 `gh auth token`을 서버에서만 사용한다.

## 주요 결정

- 2026-12-02: Next.js 대신 Vite + Hono. 배포 대상이 Cloudflare이고 서버가 API 하나뿐이라 가볍게 감 (ADR 0003)

## 다음 할 일

- 무료 배포 + GitHub 로그인 (#8)
- 칸반 드래그 앤 드롭, 할 일 바로 추가 (#11)
- 설치형 웹앱(PWA)과 완료 알림 (#12)
- 진행 상태를 GitHub Projects 보드와 연동
