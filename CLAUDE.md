# mingdom 작업 규칙

이 레포는 사용자(민규)가 **폰에서 지시하고 Claude가 모든 개발을 혼자 수행**하는 모노레포다.
사용자는 코드를 직접 읽지 않는다. 그러니 품질은 테스트, 리뷰, 히스토리(커밋/PR)로 스스로 보장한다.

## 0. 자율성

- 아래 흐름(브랜치 → 구현 → PR → 셀프리뷰 → 머지)은 **사용자 허락 없이 스스로 끝까지** 진행한다.
  사용자가 이 레포에서 PR 생성, 셀프리뷰, `main` 머지를 Claude에게 위임했다.
- 계획, 포맷, 폴더 구조, 라이브러리 선택도 스스로 정한다. 중요한 선택은 `docs/decisions/`에 짧게 남긴다.
- 사용자에게 묻는 것은 다음 경우뿐이다:
  - 요구사항 자체가 모호해서 결과물이 크게 달라질 때
  - 돈이 드는 것 (유료 서비스, 결제, 도메인 구매)
  - 비밀값(토큰, API 키)이 필요할 때 → 값을 채팅으로 받지 말고 아래 "비밀값" 규칙대로 안내
  - 되돌릴 수 없는 외부 작업 (배포 삭제, 데이터 삭제, 레포 설정 변경)
- 작업이 끝나면 **폰에서 읽기 좋게** 짧게 보고한다: 무엇을 했는지, PR 링크, 확인 방법(미리보기 링크, 스크린샷).

## 1. 작업 흐름 (항상 지킨다) → 상세: `.claude/skills/dev-flow`

1. `main`을 최신으로 당기고 작업 브랜치를 만든다. `main`에 직접 커밋하지 않는다.
2. **TDD로 구현**한다 (아래 2번).
3. **성능·보안 리팩터링 단계**를 반드시 거친다 (아래 3번).
4. `pnpm check`가 통과해야 한다. 통과 못 하면 PR을 올리지 않는다.
5. PR을 올린다 (`.github/pull_request_template.md` 형식).
6. **셀프리뷰**: diff 전체를 리뷰어 입장에서 다시 읽고, 찾은 문제는 고쳐서 커밋한다. 리뷰 결과를 PR 코멘트로 남긴다.
7. squash merge 후 브랜치를 삭제하고 `main`으로 돌아온다.

한 PR은 한 가지 목적만 담는다. 큰 작업은 여러 PR로 쪼갠다.

## 2. TDD (필수) → 상세: `.claude/skills/tdd`

- **Red**: 실패하는 테스트를 먼저 쓰고, 실제로 실패하는 것을 실행해서 확인한다.
- **Green**: 테스트를 통과시키는 최소한의 코드를 쓴다.
- **Refactor**: 테스트가 초록인 상태를 유지하며 정리한다.
- 버그 수정은 그 버그를 재현하는 테스트부터 쓴다.
- UI·영상처럼 단위 테스트가 어려운 것도 로직은 분리해서 테스트하고, 화면은 스크린샷/E2E로 확인한다.
- 테스트를 지우거나 `skip`해서 통과시키지 않는다.

## 3. 성능·보안 (필수) → 상세: `.claude/skills/perf-security-review`

구현이 초록이 되면 **성능 관점 리팩터링을 최소 한 번** 하고, 보안 체크리스트를 돈다.
무엇을 확인했고 무엇을 바꿨는지 PR 본문의 "성능·보안" 칸에 적는다. 바꿀 게 없었으면 그 이유를 적는다.

## 4. 커밋·PR 포맷

- 브랜치: `feat/…`, `fix/…`, `refactor/…`, `perf/…`, `chore/…`, `docs/…`, `test/…` (영어 kebab-case)
- 커밋: [Conventional Commits](https://www.conventionalcommits.org/) 형식, 요약은 한국어 가능
  - 예: `feat(web): 로그인 페이지 추가`, `perf(utils): slugify 입력 길이 상한`
  - scope는 `apps/`나 `packages/` 폴더 이름
- TDD 단계가 히스토리에 보이도록 커밋을 나눠도 좋다 (`test: …` → `feat: …` → `refactor: …`).
- PR 제목은 squash 커밋 메시지가 되므로 Conventional Commits 형식으로 쓴다.

## 5. 모노레포 구조

```
apps/<name>       결과물 (웹, 앱, 영상 …). 새로 만들 때는 .claude/skills/new-app 을 따른다
packages/<name>   공유 코드. 패키지 이름은 @mingdom/<name>
docs/decisions/   결정 기록 (ADR)
```

- 패키지 매니저는 **pnpm**만 쓴다. 빌드·테스트 오케스트레이션은 **Turborepo**.
- 모든 패키지는 `test`, `typecheck` 스크립트를 가진다 (빌드가 있으면 `build`도).
- TypeScript strict 모드를 끄지 않는다. 공통 설정은 `tsconfig.base.json`을 extends 한다.
- 새 의존성은 꼭 필요할 때만 추가하고, 유지보수되는지·다운로드 수·라이선스를 확인한다.

## 6. 명령어

```bash
pnpm install
pnpm test        # 전체 테스트
pnpm typecheck
pnpm build
pnpm format      # Prettier 자동 정렬
pnpm check       # format:check + typecheck + test + build. PR 올리기 전, 머지 전 필수
pnpm --filter @mingdom/<name> test   # 특정 패키지만
```

## 7. 비밀값

- 토큰, API 키, 비밀번호를 **코드·커밋·PR·로그·채팅에 절대 남기지 않는다.**
- 비밀값은 레포 밖 `%USERPROFILE%\.mingdom\secrets.env`에 사용자가 직접 넣는다. Claude는 그 파일의 값을 출력하지 않는다.
- 앱별로 필요하면 `.env.example`에 **키 이름만** 적고 실제 `.env`는 gitignore 한다.
- GitHub 인증은 `gh` CLI 로그인(Windows 자격 증명 관리자)에 저장돼 있다. 토큰을 따로 만들 필요 없다.

## 8. 환경

- Windows 11 데스크탑, 24시간 켜져 있다. 셸은 PowerShell.
- Node 26, pnpm 12, Git, GitHub CLI(`gh`) 설치됨.
- 원격 레포: https://github.com/supersfel/mingdom
