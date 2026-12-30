---
name: reels-cloud
description: PC 없이 클라우드에서 도는 릴스 자동 실행 절차 (2026-12-12~). 클라우드 예약 작업(하루 3번)이 이 절차로 주제를 고르고 대본을 써서 GitHub Actions `Reels` 워크플로에 넘긴다. 음성·렌더·게시·유튜브 업로드는 워크플로가 한다. 클라우드 세션에서 릴스를 만들 때는 reels-daily 대신 이것을 쓴다.
---

# reels-cloud: 클라우드 릴스 자동 실행

사용자 지시 2026-12-12: "너가 스스로 올리고 관리하기로 한 거잖아" — PC가 꺼져 있어도 매일 올라가야 한다.
**사람에게 묻지 않고 끝까지 한다.** 클라우드 세션은 커뮤니티 사이트·음성(Edge TTS)·유튜브 API에 직접 못 나가서, 그 일은 GitHub Actions(`.github/workflows/reels.yml`)가 한다. 이 세션은 GitHub REST(`gh api`)만 쓴다 (GraphQL 막힘).

모든 명령은 레포의 `apps/reels`에서. 시작할 때 `git checkout -q main && git pull -q && pnpm install --frozen-lockfile >/dev/null`.

## 1. 기준 읽기

`.claude/skills/reels-style/SKILL.md`를 먼저 읽는다 (주제·대본·길이 30초·take·vote 규칙). 대본 형식은 `src/script.ts`의 `Script`, 예시는 `SAMPLES`.

## 2. 오늘 몇 개, 어떤 형식

```bash
pnpm -s recent                      # today(오늘 개수) + slotTaken(이 시간대 자리가 찼는지) + next(다음 형식, #603) + 최근 7일 제목·형식
pnpm -s requests                    # 앱 요청 (있으면 그것부터, take/done은 reels-daily 1번과 같음)
asset() { id=$(gh api repos/supersfel/mingdom/releases/tags/$1 --jq .id); a=$(gh api repos/supersfel/mingdom/releases/$id/assets --jq ".[]|select(.name==\"$2\")|.id"); gh api -H "Accept: application/octet-stream" repos/supersfel/mingdom/releases/assets/$a; }
asset reels-ops strategy.json       # perDay(하루 개수), formats(형식 비중), experiments
```

- 요청이 없고 `today >= perDay`면 아무것도 만들지 않고 끝낸다.
- 요청이 없고 **`slotTaken`이 `true`면 워크플로를 보내지 않고 끝낸다** (#1010). 롱폼 예고가 저녁 자리를 맡았거나(#988) 다른 실행이 이 시간대를 이미 맡은 것이라, `today`가 계획보다 적어도 정상이다. 앱 요청은 자리와 상관없이 만든다.
- 형식은 `recent`의 **`next`를 그대로 쓴다** (#603: strategy.json 비중 대비 최근 7일에 가장 모자란 형식, 만화 썰을 올렸거나 그리기를 시도한 지 24시간이 안 됐으면 toon은 빠짐, #617 #621 — 그린 기록은 워크플로가 `reels-spent/toon-<UTC분>` 태그로 남긴다). `recent`는 strategy.json을 REST로 받는다(#616). 못 받으면 stderr에 "기본 전략으로 계산했어요"가 나오니, 그때만 위 `asset` 비중으로 모자란 형식을 직접 고른다.
- `toon`(만화 썰)은 reels-style 3-1대로 컷마다 `art`를 쓴다. **24시간에 1개** (그림 무료 한도: 컷 1장 ≈ 1,300 뉴런, 쓴 지 약 24시간 뒤에야 다시 채워짐, #617). 워크플로가 컷을 한 장이라도 그렸을 때만 `reels-spent/toon-<UTC분>` 태그를 **자동으로** 남긴다 (#627). **보내기 전에 태그를 손으로 만들지 않는다** — 그 태그가 바로 그 실행을 막았다 (12/18 19:09, #631). 손으로 샘플 그림을 그렸을 때만 `reels-spent/toon-<UTC분>`을 직접 남긴다.

## 2-1. 실화 인물 (`next`가 `life`, 지금 기본, #749)

커뮤 수집·투표·그림 검색을 하지 않는다. 3·4번 대신 이렇게 한다:

```bash
pnpm -s stock      # {"next":"stock/0002-….json","left":3}  → 그 파일이 이번 대본
```

- `next`가 있으면 그 파일을 그대로 5번으로 넘긴다 (이미 조사·검사가 끝난 대본).
- `next`가 `null`이면 reels-style 맨 위 "지금의 방향"대로 한 편을 직접 조사해 `out/jobs/<id>.json`에 쓴다. `checkScript`가 `[]`여야 하고, 4번의 **그림 미리 보기 워크플로**로 사진이 모두 되는지 보고, `asset reels-topics sheet.jpg > out/sheet.jpg`를 **열어** 얼굴이 잘리거나 이름표가 틀린 장면이 없는지 본 뒤 넘긴다 (#755). 추정 길이는 52초 이하 (53.4초가 실제 60초를 넘었다, #754). 근거 2곳을 못 찾으면 만들지 않고 끝낸다 (틀린 실화를 올리는 것보다 하루 쉬는 게 낫다).

## 2-2. 숫자 시뮬레이션 (`next`가 `sim`, #1023)

목소리 없는 형식이라 수집·투표·사진·**그림 미리 보기를 모두 건너뛴다** (미리 보기 워크플로는 이 대본을 못 읽는다).

```bash
pnpm -s stock sim   # {"next":"sims/0003-….json","left":5}  → 그 파일을 그대로 5번으로
```

`next`가 `null`이면 2-1의 `pnpm -s stock` 대본으로 대신한다. 새 대본은 autopilot이 채운다.

## 3. 주제

```bash
asset reels-topics latest.json > out/latest.json   # Actions가 07:40·11:40·18:40에 수집
```

- `at`(수집 시각)이 6시간보다 오래됐으면 수집을 다시 돌리고 끝나길 기다린다:
  `gh api -X POST repos/supersfel/mingdom/actions/workflows/reels.yml/dispatches -f ref=main` → 5번처럼 기다린 뒤 다시 받는다.
- 고르는 순서·금지 주제는 reels-style 1번, reels-daily 2번과 같다. 최근 7일 제목과 겹치지 않게.

## 4. 대본

- `out/jobs/<YYYYMMDD-HHmm>.json`에 쓴다. 검사:
  ```bash
  node --experimental-strip-types -e "import('./src/script.ts').then(m=>{const s=JSON.parse(require('fs').readFileSync(process.argv[1],'utf8'));console.log(m.checkScript(s), m.estimateSeconds(s).toFixed(1)+'s')})" out/jobs/<id>.json
  ```
  `[]`이고 추정 **26초 이하, 썰(story)은 22초 이하**여야 한다 (실제 목소리가 30초, 썰은 28초를 넘으면 워크플로가 렌더 전에 멈춘다. 썰 상한 25초 #658).
- **그림 미리 보기** (#538): 워크플로는 게시와 유튜브 업로드를 한 번에 해서, 엉뚱한 그림은 넘기기 **전에** 잡아야 한다.
  ```bash
  pnpm -s pics out/jobs/<id>.json   # 장면마다 검색어 → 붙을 그림 제목과 주소 (훅 그림은 열어서 글씨가 없는지 본다)
  ```
  그림 제목이 장면과 동떨어지거나 "맞는 그림 없음"이면 `pic` 검색어를 더 흔한 일본어 낱말로 바꿔 다시 본다 (특히 hook: 썸네일이 된다).
  - **클라우드에서 `fetch failed`(いらすとや 접속 안 됨)면 건너뛰지 말고 워크플로로 미리 본다** (#708, 12/22 `投票`→선거 전화, `寒い`→지하철 그림이 그대로 올라감). 게시·업로드 없이 그림만 찾아 끝난다:
    ```bash
    gh api -X POST repos/supersfel/mingdom/actions/workflows/reels.yml/dispatches -f ref=main \
      -f "inputs[script]=$(base64 -w0 out/jobs/<id>.json)" -f "inputs[preview]=yes"
    # 5번처럼 끝날 때까지 기다린 뒤
    asset reels-topics pics-preview.md   # 장면마다 검색어 → 그림 제목, 문제 N개
    ```
    고칠 게 있으면 검색어를 바꿔 한 번 더 미리 보고, 괜찮을 때만 5번으로 넘긴다.

## 5. 워크플로에 넘기고 기다리기

```bash
gh api -X POST repos/supersfel/mingdom/actions/workflows/reels.yml/dispatches -f ref=main -f "inputs[script]=$(base64 -w0 out/jobs/<id>.json)"
# 앱 요청이면 끝에 -f "inputs[request]=<번호>" 를 붙인다 (하루 개수 검사 예외, #547)
sleep 20; run=$(gh api "repos/supersfel/mingdom/actions/workflows/reels.yml/runs?per_page=1" --jq '.workflow_runs[0].id')
until [ "$(gh api repos/supersfel/mingdom/actions/runs/$run --jq .status)" = completed ]; do sleep 30; done
gh api repos/supersfel/mingdom/actions/runs/$run --jq .conclusion
```

- 워크플로는 자동 릴스를 게시 직전에 한 번 더 검사한다 (#547): 오늘 계획만큼 올렸거나 40분 안에 PC가 먼저 올렸으면 게시하지 않고 성공으로 끝난다(실행 요약에 "릴스 게시 안 함: 이유"). 그러면 새 릴리스가 없는 게 정상이다.
- 아침(11시 전) 편은 비공개로 올라가 그날 15:40에 저절로 공개된다 (#1052). 첫 댓글은 공개된 뒤 다음 실행이 단다.
- 성공이면 `pnpm -s recent`로 새 릴리스를 확인하고, `asset <태그> thumb.jpg > out/thumb.jpg`를 **열어 본다**. 이때는 이미 유튜브에 올라가 첫 댓글까지 달린 뒤라 **릴리스를 지우고 다시 만들지 않는다** (채널에 같은 영상이 두 개 생긴다, #538). 글자가 잘리거나 그림이 엉뚱하면 원인(검색어·코드)을 이슈로 남기고 다음 실행부터 고친다. 유튜브 업로드 단계가 건너뛰어진 실행(비밀값 없음)에서만 릴리스 삭제 후 다시 만든다 (최대 2번).
- 실패면 워크플로가 `blocked` 이슈를 만든다 (폰 알림). 로그를 보고(`gh api repos/supersfel/mingdom/actions/runs/$run/jobs`) 대본 문제(길이 등)면 고쳐서 한 번 더, 코드 문제면 이슈에 원인을 적고 끝낸다.
- **그림 한도로 실패**(로그에 "무료 그림 한도")면 기다리지 말고 **같은 주제를 썰(`story`)로 다시 써서 바로 한 번 더** 넘긴다 (`art` 대신 `pic`, 반응 2~4개). 그날 영상이 비지 않게 하는 게 먼저다 (#617). 실패 이슈엔 "썰로 대체: <릴리스 URL>"을 코멘트하고 닫는다.
- 앱 요청이었으면 `pnpm -s requests done <번호> <릴리스 URL>`.
- **`queued`로 30분 넘게 멈춤**(job 0개, 러너 배정 안 됨, 2026-12-20 #691): 이때는 `cancel`·`force-cancel`이 409("has not been queued yet")로 안 먹는다. 같은 대본으로 **한 번 더 보내고**, 멈춰 있던 옛 실행이 `pending`으로 바뀌는 순간 `gh api -X POST repos/supersfel/mingdom/actions/runs/<옛 id>/cancel`로 취소한다. 놓쳐서 옛 실행이 나중에 돌아도 게시 직전 검사가 막는다: 같은 시간대면 선점 태그(#638), 다른 시간대로 넘어가도 **같은 제목이 7일 안에 있으면 게시 안 함**(#691, 앱 요청 포함). 실행 요약에 "릴스 게시 안 함: 같은 제목…"이 보이면 정상이다.

## 6. 끝

한국어 한두 줄: 만든 릴스 제목, 릴리스 URL, 유튜브에 올라갔는지(워크플로 "유튜브 업로드" 단계가 돌았는지). 레포 비밀값 `YOUTUBE_REFRESH_TOKEN`이 없으면 업로드 단계는 건너뛴다 → #325 "유튜브 연결 정보를 레포로 옮기기" 확인.
