# 0003. 대시보드(hq) 스택: Vite + React + Hono

- 상태: 채택
- 날짜: 2026-12-02

## 배경

`new-app` 스킬의 웹 기본값은 Next.js다. hq는 GitHub 데이터를 읽어 보여주는 개인용 대시보드이고, 무료 배포 대상은 Cloudflare다.

## 결정

- 프론트: **Vite + React** SPA. 애니메이션은 **Motion**(`LazyMotion`으로 지연 로딩).
- 서버: **Hono** 앱 하나 (`/api/overview`). 같은 코드를 Node(로컬)와 Cloudflare Workers(배포)에서 돌릴 수 있다.
- 서버 코드는 Node 26의 타입 제거 기능으로 빌드 없이 실행한다 (`erasableSyntaxOnly`, `.ts` 확장자 import).
- DB 없음. GitHub GraphQL 한 번 호출로 이슈, PR, `apps/*/PROJECT.md`를 모두 가져오고 30초 캐시한다.

## 이유

- Next.js를 Cloudflare에 올리려면 어댑터가 필요하고, 서버 기능은 API 하나라 과하다.
- Hono는 Cloudflare Workers의 사실상 표준이고 Node에서도 그대로 돈다.

## 결과

- GitHub 토큰은 서버에서만 쓰고 브라우저로 보내지 않는다.
