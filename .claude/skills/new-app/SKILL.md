---
name: new-app
description: mingdom 모노레포에 새 결과물(웹, 모바일 앱, 영상, API 서버 등)이나 공유 패키지를 추가할 때 사용한다. apps/ 또는 packages/ 아래에 표준 구조와 test/typecheck/build 스크립트를 갖춘 프로젝트를 만든다.
---

# new-app: 새 앱·패키지 추가

`dev-flow` 안에서 진행한다 (브랜치: `feat/<name>-scaffold`). 뼈대만 만드는 PR과 기능 PR을 나눈다.

## 0. 기획 먼저: 스펙 → 프로젝트 → 이슈

새 결과물은 코드보다 먼저 아래를 한 PR(`docs/<name>-spec`)로 만든다. 예: `apps/bungeoppang`.

1. 레이블 `app:<name>`과 GitHub 마일스톤 `<표시 이름> v1`을 만든다.
2. `apps/<name>/SPEC.md`에 다음을 쓴다.
   - 한 줄 소개, 핵심 루프·사용 흐름, 화면, 데이터, 기술, 범위 밖
   - **단계** (단계 하나 = 이슈 하나)
3. `apps/<name>/PROJECT.md`를 상태 `기획`으로 쓴다.
4. 플랫폼, 스택처럼 큰 선택은 `docs/decisions/`에 ADR로 남긴다.
5. 머지 후 SPEC의 단계마다 이슈를 만든다.
   - 레이블: `app:<name>`, 마일스톤, 보드 `Todo`
   - 본문 "## 목표"는 대시보드 카드 설명이 되니 한두 문장으로 쓴다.
6. 이슈를 순서대로 `dev-flow`로 진행한다. 첫 이슈는 보통 "뼈대와 배포"다.

## 기본 스택 (특별한 이유가 없으면 이것을 쓴다)

| 종류      | 위치              | 기본 선택                                                                                                |
| --------- | ----------------- | -------------------------------------------------------------------------------------------------------- |
| 웹·웹게임 | `apps/<name>`     | Vite + React + Motion, PWA. Cloudflare Workers 정적 자산으로 배포 (ADR 0003, 0005). 서버가 필요하면 Hono |
| 모바일 앱 | `apps/<name>`     | Expo (React Native) + TypeScript                                                                         |
| 영상      | `apps/<name>`     | Remotion                                                                                                 |
| API 서버  | `apps/<name>`     | Hono + TypeScript                                                                                        |
| 공유 코드 | `packages/<name>` | 순수 TypeScript, `@mingdom/<name>`                                                                       |

다른 걸 고르면 `docs/decisions/NNNN-<제목>.md`에 이유를 남긴다.
공식 생성기(`pnpm create vite` 등)가 있으면 그것을 쓰고, 최신 공식 문서를 확인한다.

## 모든 새 프로젝트가 갖출 것

- `package.json`
  - `name`: 앱은 폴더 이름, 패키지는 `@mingdom/<name>`
  - `"private": true`
  - scripts: `test`, `typecheck` (빌드가 있으면 `build`, 실행이 있으면 `dev`)
- `tsconfig.json`: 프레임워크 설정을 쓰되 `strict: true` 유지. 가능하면 `../../tsconfig.base.json` extends
- 테스트: Vitest (프레임워크가 요구하면 예외). 처음부터 테스트 1개 이상
- `README.md`: 무엇인지, 실행 방법, 확인 방법
- 비밀값이 필요하면 `.env.example`에 키 이름만
- PWA라면: `public/manifest.webmanifest`, `icon.svg`, 직접 쓴 `public/sw.js`(테스트는 `apps/bungeoppang/src/sw.test.ts` 방식). PNG 아이콘(192, 512)은 SVG를 ego 브라우저로 그 크기에 맞춰 스크린샷해 만든다 (이미지 도구 설치 불필요)

## 확인

```powershell
pnpm install
pnpm check
```

루트 `pnpm check`가 새 프로젝트까지 포함해 통과해야 한다.
웹·앱은 dev 서버를 띄워 화면을 확인하고, 사용자에게 보여줄 스크린샷을 남긴다.
