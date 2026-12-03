# 0007. 내 앱은 hq 안에서 연다 (iframe 뷰어)

- 날짜: 2026-12-03
- 상태: 채택
- 이슈: #139

## 배경

hq(mingdom)를 홈 화면 앱으로 쓰는데, "내 앱"을 누르면 `target=_blank` 때문에 주소창이 달린 브라우저 탭이 떴다.
한 앱 안에서 움직이는 느낌이 아니고, 쓸데없는 헤더가 보였다 (사용자 피드백).

## 결정

- "내 앱"을 누르면 hq 안에서 화면 가득 `iframe`으로 연다. 작은 "✕ mingdom" 알약과 뒤로 가기로 돌아온다.
- hq CSP `frame-src https://*.supersfel.workers.dev`: 우리 앱만 띄운다.
- 각 앱 `_headers`의 `frame-ancestors`는 `https://mingdom-hq.supersfel.workers.dev`만 허용한다 (다른 사이트는 못 띄움).
- iframe `sandbox`에 `allow-top-navigation`을 넣지 않는다: 앱이 hq를 다른 곳으로 보낼 수 없다.
- 브라우저는 다른 출처 iframe의 진동을 막으므로, 앱이 `postMessage({type:'mingdom:vibrate'})`로 부탁하면 hq가 울린다.
  hq는 지금 연 앱의 출처에서 온 메시지만, 최대 10단계·단계당 1초까지만 받는다.

## 다른 선택지

- 같은 출처로 프록시(hq/apps/<앱>): 앱마다 경로 기준을 바꿔야 해서 큼. 필요해지면 다시 본다.
- 각 앱을 따로 설치: 앱마다 아이콘이 늘고, hq에서 넘어갈 때 여전히 브라우저 탭이 뜬다.

## 영향

- 앱을 직접 주소로 열거나 따로 설치해도 예전처럼 동작한다.
- `*.supersfel.workers.dev`는 같은 사이트(eTLD+1)라 iframe 안에서도 앱 저장 데이터가 그대로 이어진다.
