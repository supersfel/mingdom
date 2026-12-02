---
name: new-app
description: mingdom 모노레포에 새 결과물(웹, 모바일 앱, 영상, API 서버 등)이나 공유 패키지를 추가할 때 사용한다. apps/ 또는 packages/ 아래에 표준 구조와 test/typecheck/build 스크립트를 갖춘 프로젝트를 만든다.
---

# new-app: 새 앱·패키지 추가

`dev-flow` 안에서 진행한다 (브랜치: `feat/<name>-scaffold`). 뼈대만 만드는 PR과 기능 PR을 나눈다.

## 기본 스택 (특별한 이유가 없으면 이것을 쓴다)

| 종류      | 위치              | 기본 선택                          |
| --------- | ----------------- | ---------------------------------- |
| 웹        | `apps/<name>`     | Next.js (App Router) + TypeScript  |
| 모바일 앱 | `apps/<name>`     | Expo (React Native) + TypeScript   |
| 영상      | `apps/<name>`     | Remotion                           |
| API 서버  | `apps/<name>`     | Hono + TypeScript                  |
| 공유 코드 | `packages/<name>` | 순수 TypeScript, `@mingdom/<name>` |

다른 걸 고르면 `docs/decisions/NNNN-<제목>.md`에 이유를 남긴다.
공식 생성기(`pnpm create next-app` 등)가 있으면 그것을 쓰고, 최신 공식 문서를 확인한다.

## 모든 새 프로젝트가 갖출 것

- `package.json`
  - `name`: 앱은 폴더 이름, 패키지는 `@mingdom/<name>`
  - `"private": true`
  - scripts: `test`, `typecheck` (빌드가 있으면 `build`, 실행이 있으면 `dev`)
- `tsconfig.json`: 프레임워크 설정을 쓰되 `strict: true` 유지. 가능하면 `../../tsconfig.base.json` extends
- 테스트: Vitest (프레임워크가 요구하면 예외). 처음부터 테스트 1개 이상
- `README.md`: 무엇인지, 실행 방법, 확인 방법
- 비밀값이 필요하면 `.env.example`에 키 이름만

## 확인

```powershell
pnpm install
pnpm check
```

루트 `pnpm check`가 새 프로젝트까지 포함해 통과해야 한다.
웹·앱은 dev 서버를 띄워 화면을 확인하고, 사용자에게 보여줄 스크린샷을 남긴다.
