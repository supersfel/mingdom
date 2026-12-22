---
name: ui-check
description: mingdom 앱의 화면(UI)을 바꾼 뒤, PR 올리기 전에 반드시 돌리는 화면 검사. 라이트·다크 모드 × 폴드8 펼침(940×705)·커버(475×751)로 모든 주요 화면을 스크린샷 찍고, 글자가 배경에 묻혀 안 보이는 곳(대비 미달)을 자동으로 찾는다. 색, CSS, 새 화면, 새 컴포넌트를 건드렸으면 사용한다.
---

# ui-check: 화면 검사 (색 대비 + 다크 모드)

사용자 원칙: **어떤 화면, 어떤 테마에서도 글자가 안 보이는 일은 절대 없어야 한다.** (CLAUDE.md 8-1 "색과 대비")

## 1. 빠른 검사 (단위 테스트, 브라우저 없음)

각 앱의 `colors.test.ts`가 CSS 토큰을 라이트·다크 둘 다 검사한다 (`@mingdom/utils`의 `checkThemePairs`).

- 새 글자색 토큰이나 새 배경 토큰을 만들면 이 테스트의 `text`/`on` 목록에 **반드시 추가**한다.
- 색을 인라인으로 정하는 곳(예: 붕어빵 상점 아이콘 `ICON`)은 `contrastRatio`로 테스트한다.

## 2. 실제 화면 검사 (ego-browser)

`ui-audit.mjs`가 화면마다 라이트/다크 × 펼침/커버로:

- 스크린샷을 찍고
- 화면의 모든 글자를 실제로 칠해진 배경(겹친 요소, 반투명, 그라디언트 색 전부)과 비교해 WCAG AA(4.5:1, 큰 글자 3:1) 미달을 찾는다.
  애니메이션 도중 잡힌 것은 두 번 검사해서 걸러낸다. 사진(`url()`) 위 글자는 판단하지 못하므로 눈으로 본다.

1. 앱을 빌드하고 띄운다.
   - 붕어빵: `pnpm --filter bungeoppang build` 후 `apps/bungeoppang`에서 `pnpm exec vite preview --port 4174 --strictPort` (백그라운드)
   - hq: `pnpm --filter hq build` 후 `apps/hq`에서 `node src/server/node.ts` (백그라운드, 8787, `gh` 로그인으로 실제 데이터)
2. scratchpad에 앱별 스크립트를 쓴다 (UTF-8 `.mjs`):

```js
const { auditScreens } =
  await import('file:///C:/dev/mingdom/.claude/skills/ui-check/ui-audit.mjs');
const OUT = 'C:/.../scratchpad/audit'; // 슬래시로
const task = await taskSpace('ui check');
const page = task.page('p1');
const problems = await auditScreens(page, {
  url: 'http://127.0.0.1:8787/',
  out: OUT,
  // before: (p) => p.evaluate(() => localStorage.setItem('key', '...')), // 상태 심기 (선택)
  screens: [
    { name: 'home' },
    {
      name: 'tasks',
      prepare: async (p) =>
        p.evaluate(() =>
          [...document.querySelectorAll('[role=tab]')]
            .find((b) => b.textContent.includes('할 일'))
            ?.click(),
        ),
    },
  ],
});
(await import('node:fs')).writeFileSync(OUT + '/result.json', JSON.stringify(problems));
console.log(problems.length);
```

3. 실행: `ego-browser nodejs -e "await import('file:///C:/.../round-01.mjs')"` (PowerShell, PATH 다시 읽기는 CLAUDE.md 8-0)
   - 저장된 테마 선택(`localStorage`에서 키에 `theme`가 든 light/dark 값)은 검사 중인 테마로 맞춘 뒤 찍고, 화면의 `data-theme`이 그래도 다르면 검사가 멈춘다 (#690). 거짓 "0개"를 막는다.
   - **상태 심기(`localStorage`)는 로컬 주소(127.0.0.1)에서만** 한다. ego는 사용자의 브라우저 프로필이라 배포 주소에 심으면 실제 저장을 덮어쓴다(#719). 배포본에서 꼭 필요하면 먼저 그 키를 읽어 파일로 남기고, 끝나면 원래 값으로 되돌린다(없었으면 지운다).
4. `result.json`이 **빈 배열 `[]`이 될 때까지** 고친다. 결과가 0이어도 다크 스크린샷 두 장(펼침·커버)은 눈으로 한 번 본다.
5. PR 본문 "확인 방법"에 검사한 화면 목록과 결과(0개)를 적는다.

## 고치는 법

- 글자에는 **글자용 토큰**만 쓴다: `--text`, `--sub`, `--*-text`, 진한 채움 위에는 `--on-*`.
  채움용 색(`--primary`, `--accent`, `--green`, `--faint` …)을 `color:`에 쓰지 않는다.
- 밝은 채움 위에는 어두운 글자, 어두운 채움 위에는 흰 글자. 테마에 따라 채움 색이 뒤집히면(`var(--text)` 배경 등) 글자도 `--on-text`처럼 같이 뒤집히는 토큰을 쓴다.
- 그라디언트·무늬(선반 줄무늬 등) 위 글자는 반투명이 아닌 단단한 받침(pill 배경)을 깐다. `text-shadow`로 때우지 않는다.
- 숫자로 확인: `node -e "import('file:///C:/dev/mingdom/packages/utils/src/contrast.ts').then(m => console.log(m.contrastRatio('#fff', '#3d7bff')))"`
