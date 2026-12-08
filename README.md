# mingdom

민규의 왕국. 웹, 앱, 영상 등 모든 프로젝트를 담는 모노레포입니다.

- 모든 개발은 Claude Code가 바이브 코딩으로 진행합니다. 지시는 폰에서 합니다.
- 작업 규칙은 [CLAUDE.md](CLAUDE.md)에, 반복 작업 절차는 [.claude/skills](.claude/skills)에 있습니다.
- **이 환경을 내 것으로 세팅하려면** → [docs/setup/README.md](docs/setup/README.md) (사람이 할 일 + Claude에게 붙여넣을 프롬프트)

## 구조

```
apps/       실제 결과물 (웹, 앱, 영상 등)
packages/   여러 앱이 공유하는 코드
docs/       결정 기록(ADR) 등 문서
```

## 자주 쓰는 명령

```bash
pnpm install     # 의존성 설치
pnpm test        # 전체 테스트
pnpm typecheck   # 타입 검사
pnpm build       # 전체 빌드
pnpm check       # 위 세 가지를 한 번에 (머지 전 필수)
```
