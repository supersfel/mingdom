---
name: reels-daily
description: 오늘의 릴스 자동 실행 절차. 예약 작업(하루 3번 돌지만 자동 릴스는 strategy.json의 perDay개, 기본 1)이 "자동 릴스 + 앱 요청 처리"를 할 때, 또는 요청만 처리할 때 쓴다. 수집 → 주제 고르기 → 대본 → 영상·게시 → 요청 이슈 닫기, 실패하면 이슈로 알림.
---

# reels-daily: 릴스 자동 실행

예약 작업이 이 레포의 전용 작업 폴더(`C:\dev\mingdom-reels`, 아래 0번)에서 실행한다. **사람에게 묻지 않고 끝까지 한다.** 코드는 바꾸지 않는다 (고칠 게 보이면 이슈만 만든다). 모든 명령은 `apps/reels`에서.

인자: `auto` = 자동 릴스 1개 + 요청 처리, `requests` = 요청만.

## 0. 준비

**사람(과 대화 중인 Claude)이 쓰는 `C:\dev\mingdom`의 브랜치는 절대 바꾸지 않는다.** 그 폴더에서 `git checkout`/`pull`을 하면 진행 중인 브랜치 작업이 끊긴다 (2026-12-09 19:07, ship 중이던 #359가 끊김 → #361). 예약 작업은 전용 작업 폴더 `C:\dev\mingdom-reels`(git worktree, 최신 `origin/main`)에서만 돈다:

```bash
cd /c/dev/mingdom && git fetch -q origin main
[ -d /c/dev/mingdom-reels ] || git worktree add -q --detach /c/dev/mingdom-reels origin/main
cd /c/dev/mingdom-reels && git reset -q --hard origin/main && pnpm install --frozen-lockfile >/dev/null
cd apps/reels
```

이후 모든 명령은 `C:\dev\mingdom-reels\apps\reels`에서. 이 폴더는 예약 작업 전용이라 위의 `reset --hard`로 매번 최신으로 맞춘다 (렌더 결과 `out/`은 git이 무시해서 남는다).

## 1. 앱 요청 처리 (auto·requests 둘 다)

```bash
pnpm -s requests            # 열린 요청 목록 (JSON). making:true는 이미 누가 맡은 것 → 건너뜀
pnpm -s requests take <번호> # 앱에 "만드는 중"
```

요청마다:

- `topic`이 있으면 그 주제로, 비어 있으면 2번처럼 오늘 수집 결과에서 고른다.
- `format`: `auto`면 주제에 맞게 고른다 (편 가르기 → `card`, 사연 → `story`, 여러 개 → `top3`).
- 3~4번으로 만들고 `pnpm -s requests done <번호> <릴리스 URL>`.

> **먼저 `.claude/skills/reels-style/SKILL.md`를 읽는다.** 주제·대본·모양의 기준(빠르게, 매번 다르게, 올드 금지, 캡처 느낌)은 거기 있다.

## 1-1. 성과·전략 먼저 (auto, 하루 첫 실행)

```bash
pnpm -s youtube:stats; pnpm -s ops:report   # 릴스별 조회 갱신 + 채널 지표 스냅샷(ops.json, 실시간 조회 반영 #430)
cat out/ops/strategy.json   # 하루 개수(perDay)·형식 비중(formats)·실험 (#423, 이틀마다 reels-ops가 정함)
```

- 오늘 만들 개수와 형식은 **strategy.json을 따른다**. 형식은 `pnpm -s recent`의 **`next`를 그대로 쓴다** (#603: 비중 대비 최근 7일에 가장 모자란 형식. PC가 형식을 직접 고르다 만화 썰 `toon`이 7일째 0개였다). `toon`이면 reels-style 3-1대로 컷마다 `art`를 쓴다 (그림은 `toon-art`가 PC의 `wrangler login`으로 그림, 24시간에 1개, 한도로 실패하면 같은 주제를 썰로, #617). `experiments`에 적힌 실험이 있으면 오늘 대본에 반영한다.
- **마지막 결정이 2일 이상 전이면 개선 회차를 먼저 한다** (#627): `.claude/skills/reels-ops` 절차대로 확인·분석하고 `ops:decide`로 결정을 기록한다. 그 뒤 새 strategy.json으로 오늘 릴스를 만든다.
- 유튜브 연결 전(`not connected`)이면 건너뛴다. 인스타·틱톡 수치는 `.claude/skills/reels-stats`.

> **`next`가 `life`면(지금 기본, #749)** 2·3번 대신 `pnpm -s stock`이 알려 주는 대본을 4번에서 바로 만든다. 재고가 없으면 reels-cloud 2-1번대로. `next`가 `sim`이면 `pnpm -s stock sim`의 대본을 똑같이 만든다 (#1023). PC가 만들지 말지는 아래 2번의 "클라우드가 주 담당" 규칙을 그대로 따른다.

## 2. 주제 고르기 (auto)

```bash
pnpm -s collect             # out/topics/<시각>.json
pnpm -s recent              # 최근 7일에 만든 릴스 제목 + 오늘 개수 + next(만들 형식) + slotTaken(true면 자동 릴스는 만들지 않음, #1010)
```

- **자동 릴스는 클라우드(reels-cloud)가 주 담당이다** (#538): PC 예약 실행과 클라우드 실행이 같은 시각(08·12·19시쯤)에 돌아 둘 다 `today < perDay`를 보고 하나씩 만들어 하루 계획을 넘겼다 (12/15 4개, 12/16 08시 2개). 그래서 PC는 **오늘 Reels 워크플로 수동 실행(`workflow_dispatch`)이 실패했거나, 지금보다 40분 넘게 지난 클라우드 시각(08:10·12:10·19:10) 수보다 `today`가 적을 때만** 자동 릴스를 1개 만든다. 아니면 요청만 처리한다.
- **만들기 직전에 진행 중인 Reels 실행을 본다** (#968): `gh run list --workflow reels.yml --limit 5 --json status,event,createdAt --jq '.[]|select(.status!="completed")'`에 나오는 것이 있으면 끝날 때까지 기다렸다가 `pnpm -s recent`로 `today`를 다시 센다. 12/28 19:08에 저녁 시각을 18:10으로 잘못 알고 클라우드와 같은 대본을 만들 뻔했다.
- **자동 릴스는 하루 `perDay`개** (strategy.json, 기본 1, 최대 3. #320 반복 콘텐츠 정책 대비). `today`가 `perDay` 이상이면 자동 릴스는 만들지 않고 요청만 처리한다. 그래서 하루 첫 실행(보통 08시)이 그날 `talk` 1~3위 중 댓글이 가장 갈리는 글 하나를 고른다.
- 콘셉트는 `apps/reels/SPEC.md` 0번 "댓글에서 편 갈리는 오늘의 논쟁"이다. 순서는 `talk`(지금 댓글이 제일 많이 달리는 글, 사이트별 상대값) → `debates` → `topics` → `hot` (#294). 사용자 2026-12-07: "주제가 구리다, 지금 커뮤에서 핫한 걸로" — `talk` 위쪽에서 양쪽 입장이 나오는 글을 먼저 본다.
- **오늘 수집된 글에서만 고른다.** 오래된 논쟁(부먹찍먹, 민초 등)을 지어내지 않는다.
- 최근 7일 제목과 겹치는 주제는 고르지 않는다.
- 피할 주제: 정치(사람 이름 포함), 사건사고, 혐오(성별·지역·인종·종교), 성적인 것, 실명 일반인. 애매하면 버리고 다음 주제를 본다.
- 원문은 링크 제목만 본다. 본문을 퍼 오지 않는다. 대본은 요약과 일반적인 양쪽 입장으로만 쓴다.

## 3. 대본 (JSON)

- 고른 글이 있으면 `post`를 넣는다 (#303): `site`는 수집 결과의 `source`, `title`은 목록 제목 그대로, `comments`는 목록에 보이던 숫자(없으면 빼기), `summary`는 쓰지 않는다(#558: 읽지도 그리지도 않음, 예전 대본에 있으면 무시). 본문을 퍼 오지 않는다. 첫 본문 줄은 훅을 되풀이하지 않는다(reels-style 2).

- 형식: `src/script.ts`의 `Script`. 예시: `SAMPLES`, `out/jobs/*.json`.
- 규칙 (`checkScript`가 검사):
  - 훅 26자, 화면 글자 24자, 그림 검색어(`pic`)는 **일본어 = いらすとや 일러스트(기본)**, 영어 = 사진 (reels-style 4번).
  - 이슈 정리·썰은 `take`(화면 24자)와 `vote` 필수 (질문 20자, 선택지 12자). 15~50초 분량.
- 말투: 친구한테 얘기하듯 짧은 구어체. **본문은 1인칭 썰**(reels-style 3번 "썰 쓰는 법"), 양쪽 입장은 댓글(대댓글)이 나눠 맡는다. 그다음 **`take`(내 생각) 한 줄**로 이 채널의 입장을 이유와 함께 (card·story 필수, reels-style 7번 — 수익화 조건).
- `sources`에는 사이트 이름을 넣는다. 원문 링크는 `out/jobs/<id>.md`에 메모한다.
- 저장: `out/jobs/<YYYYMMDD-HHmm>.json`. 확인 명령:

```bash
node --experimental-strip-types -e "import('./src/script.ts').then(async m=>console.log(m.checkScript(JSON.parse(require('fs').readFileSync('out/jobs/<id>.json','utf8')))))"
```

빈 배열 `[]`이 나와야 한다.

## 4. 영상·게시

```bash
pnpm -s make out/jobs/<id>.json out/<id> --publish --quota   # 마지막 줄 = 릴리스 URL (앱 요청이면 --quota 빼기)
```

- `--quota`(#547): 오늘 개수가 계획(perDay) 이상이거나 40분 안에 다른 릴스가 올라갔으면 렌더 전·게시 직전에 멈추고 "릴스 게시 안 함: 이유"를 찍는다. 이때는 만들지 않은 것이 정상이니 그대로 끝낸다.

`out/<id>/thumb.jpg`를 열어 본다. 그림·사진이 주제와 안 맞거나 글자가 잘리면 `pic`·문장을 고쳐서 다시 만든다 (최대 2번). 이미 게시했다면 `pnpm -s unpublish <태그>`로 지우고 다시 올린다 (릴리스·태그와 함께 그 실행이 잡은 시간대 잠금도 풀어 준다, #700. `gh release delete`만 쓰면 재게시가 "다른 실행이 먼저 맡았어요"로 막힌다).

## 4-1. 내 유튜브에 올리기 (연결돼 있을 때만, #394)

`~/.mingdom/youtube-token.json`이 있으면 방금 게시한 릴스를 **공개**로 올리고(#403 자동 관리), 올린 릴스 전체 조회수를 갱신한다. 없으면 건너뛴다 (사용자가 아직 연결 안 함, `apps/reels/YOUTUBE.md`).

```bash
test -f "$USERPROFILE/.mingdom/youtube-token.json" && pnpm -s upload && { pnpm -s youtube:comment; pnpm -s youtube:stats && pnpm -s ops:report; }
# upload: 안 올린 최신 릴스, 마지막 줄 = youtu.be 링크. 썸네일·대본이 찜찜하면 upload --private 후 이슈로 알림
```

- 11시 전에 올리면 바로 공개되지 않고 그날 15:40에 공개되게 예약된다 (#1052). 앱에서 요청한 편은 `pnpm -s upload --no-hold`로 바로 공개한다.
- 공개는 자체 점검(3·4번, reels-style 7번)을 통과했을 때만. 하루 `perDay`개 넘게 올리지 않는다 (ADR 0009).
- `not connected`·`token request failed: 400 invalid_grant`이면 토큰이 만료된 것: 5번처럼 이슈를 남기고 #325에 "유튜브 다시 연결"을 추가한다. 영상 만들기 자체는 실패가 아니다.

## 5. 실패하면

어느 단계든 2번 다시 해도 안 되면 이슈로 남기고 멈춘다. `blocked` 레이블을 붙이면 hq가 5분 안에 폰으로 "막혔어요" 알림을 보낸다 (#428):

```bash
gh api repos/supersfel/mingdom/issues -f title="릴스 자동 실행 실패: <단계> (<날짜>)" \
  -f body="<무슨 명령이 어떤 오류로>" -f "labels[]=type:fix" -f "labels[]=app:reels" -f "labels[]=priority:high" -f "labels[]=blocked"
```

맡았던 요청이 있으면 `reels:making` 레이블을 떼서(`gh api -X DELETE repos/supersfel/mingdom/issues/<번호>/labels/reels:making`) 다음 실행이 다시 잡게 한다.

## 6. 끝

마지막 메시지에 한국어로 한두 줄 남긴다: 만든 릴스 제목, URL, (올렸으면) 유튜브 링크, 처리한 요청 번호.
