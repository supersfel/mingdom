---
name: 관리 대시보드
status: 운영 # 기획 | 개발 | 운영 | 중단
url: https://mingdom-hq.supersfel.workers.dev
icon: 📊
---

# hq

mingdom의 할 일, PR, 프로젝트 현황을 폰에서 한눈에 보는 대시보드.

## 현황

- 상태: 운영 (Cloudflare Workers)
- 배포: https://mingdom-hq.supersfel.workers.dev (Cloudflare Workers 무료, 정적 자산 포함). OAuth App: github.com/settings/applications/4074843
- 스택: Vite + React + Motion, API는 Hono (로컬은 Node, 배포는 Cloudflare Workers)
- 로그인: GitHub OAuth, supersfel 계정만 허용. 로그인 사용자의 토큰을 암호화 쿠키에 보관 (서버에 장기 토큰 없음)
- 데이터 저장소: 없음. GitHub GraphQL API와 `apps/*/PROJECT.md`를 그대로 읽음 (서버에서 10초 캐시, 앱은 화면에 떠 있는 동안 20초마다 새로 봄 → 새 일이 30초 안에 보임)
- 무료 한도 메모: GitHub API 5,000 요청/시간(10초 캐시로 시간당 최대 360), Workers 무료 하루 10만 요청

## 화면

- **폴드 대응**: 접은 화면(600px 미만)은 한 줄. 펼친 화면은 가운데 접히는 선을 기준으로 두 판(홈: 왼쪽 요약 고정·오른쪽 자세히 스크롤, PR: 두 줄 카드, 할 일: 왼쪽 목록·오른쪽 상세). 접은 화면 할 일 보드는 진행 중·할 일·완료 전환 버튼으로 한 칸씩
- **화면 테마**: 헤더의 테마 버튼으로 자동(폰 설정)·라이트·다크를 고른다. 이 폰에 저장되고, 첫 화면 전에 적용돼 깜빡이지 않는다 (`public/theme-boot.js`, `web/theme.ts`)
- **자동 업데이트**: 앱이 다시 화면에 보일 때·새로고침 때 새 버전이면 다시 불러옴 (`web/update.ts`)
- **설치형 앱(PWA)**: 폰에서 "앱으로 설치"를 누르면 홈 화면에 mingdom 아이콘이 생기고 주소창 없이 열린다. 서비스 워커는 화면 껍데기와 빌드 파일만 저장하고 `/api`, `/auth`(로그인·GitHub 데이터)는 절대 저장하지 않는다
- **내 앱**: 홈 맨 위. 각 앱 `PROJECT.md`에 `url`이 있으면 아이콘으로 나오고 누르면 열린다 (`icon:`에 이모지 하나, 없으면 이름 첫 글자. `hq` 자신과 `중단`인 앱은 빼고)
- 홈: 이번 주 진행률과 숫자 카드, **지금 하는 일**(설명 포함), **분류별 현황**(앱·영역별 진행/할 일/완료), 최근 활동
- 할 일: 진행 중 · 할 일 · 완료 전환 + **한 줄 목록**(아이콘·제목·분류·시간, 말머리 "붕어빵:"은 떼고 막힘만 배지). 누르면 상세(접은 화면은 아래 시트, 펼친 화면은 접히는 선 오른쪽 판). 분류 칩으로 걸러 보기
- 홈 "오늘 끝낸 일": 최근 24시간에 닫힌 이슈 최대 5개 (없으면 숨김), 누르면 상세
- 홈 "지금 하는 일": 같은 줄 스타일 + 한두 줄 설명, 누르면 같은 상세 시트
- 작업 상세 "Claude에게 물어보기": "#번호 제목"을 클립보드에 복사하고 claude.ai/code를 열어요 (앱이 깔려 있으면 앱으로). 붙여넣고 바로 질문. "PC 세션 주소 넣기"로 Remote Control 연결된 PC 세션 링크를 저장하면 새 채팅 대신 그 세션이 열려요 (폰 localStorage, claude.ai https 주소만, #104)
- 작업 상태는 Projects 보드 Status를 따르고, 보드에 없으면 연결된 PR로 판단
- 작업 설명은 이슈 본문의 "## 목표" 첫 문단 (최대 140자)
- 분류는 이슈 레이블 `app:<이름>` → `area:<이름>` → 기타 순
- PR: 최근 PR과 상태, 변경 줄 수
- **여행** (일정 & 여행): 여행 목록(D-day, 날짜) → 누르면 날짜별 일정 타임테이블. **시간을 누르면** 그 시간대의 갈아탈 옵션 A·B·C와 **앱 안 지도**(구글맵 임베드, API 키 없음)가 오른쪽(접은 화면은 아래)에 나온다. 옵션의 📍 지도를 누르면 지도가 그 장소로 바뀌고, "구글맵에서 열기"로 길찾기. "확정"(예약한 것)과 "코스 후보", 상황별 거르기(추워서 실내로·걷기 편한 곳·야경·먹고 쉬기·쇼핑) (#136, #142)
  - CSP `frame-src`는 구글맵(`www.google.com`, `maps.google.com`)만 허용
  - 여행 데이터는 `packages/trips`(`@mingdom/trips`)의 코드. 새 여행은 파일 하나 만들고 `TRIPS`에 추가. 공개 레포라 예약번호·이름·연락처는 넣지 않는다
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

- 2026-12-03: 내 앱은 브라우저 탭 대신 hq 안 전체 화면(iframe)으로 연다. 뒤로 가기·✕ 알약으로 돌아옴, 진동은 hq가 대신 (ADR 0007, #139)
- 2026-12-02: Next.js 대신 Vite + Hono. 배포 대상이 Cloudflare이고 서버가 API 하나뿐이라 가볍게 감 (ADR 0003)
- 2026-12-03: 글자색은 글자용 토큰(`--*-text`, `--on-*`)만 쓰고 라이트·다크 모두 WCAG AA 대비를 지킴. `colors.test.ts`와 `ui-check` 스킬로 검사
- 2026-12-03: 다크 토큰은 `:root[data-theme='dark']`. 사용자가 고른 테마가 폰 설정보다 우선
- 2026-12-03: 여행은 별도 앱(`apps/trip`) 대신 hq의 "여행" 탭으로 (사용자 요청). 로그인 뒤에서만 보이고, 데이터는 DB 없이 코드(`@mingdom/trips`)

## 다음 할 일

- 칸반 드래그 앤 드롭, 할 일 바로 추가 (#11)
- 작업 완료 푸시 알림 (#12)
- 진행 상태를 GitHub Projects 보드와 연동
