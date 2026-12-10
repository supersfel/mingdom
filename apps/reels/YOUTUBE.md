# 유튜브 업로드 연결 (한 번만, 약 10분)

Claude가 릴스를 내 채널에 **비공개로** 올리려면 Google에 "업로드 권한"을 한 번 줘야 해요. 전부 무료예요.

## 1. Google Cloud에서 (PC 브라우저)

1. https://console.cloud.google.com 에 릴스 채널 Google 계정으로 로그인 → 위쪽 프로젝트 선택 → **새 프로젝트** (이름: `mingdom-reels`)
2. 왼쪽 메뉴 **API 및 서비스 → 라이브러리** → `YouTube Data API v3` 검색 → **사용**
3. **API 및 서비스 → OAuth 동의 화면** → 사용자 유형 **외부** → 앱 이름 `mingdom-reels`, 이메일은 내 것 → 저장. "테스트 사용자"에 내 Google 계정 추가
4. 같은 화면에서 **앱 게시(프로덕션으로 푸시)** 를 눌러 두기 — 테스트 상태면 7일마다 다시 연결해야 해요
5. **API 및 서비스 → 사용자 인증 정보 → 사용자 인증 정보 만들기 → OAuth 클라이언트 ID** → 애플리케이션 유형 **데스크톱 앱** → 만들기
6. 나온 **클라이언트 ID**와 **클라이언트 보안 비밀번호**를 `%USERPROFILE%\.mingdom\secrets.env`에 직접 적기 (채팅에 붙이지 마세요):

```
YOUTUBE_CLIENT_ID=...
YOUTUBE_CLIENT_SECRET=...
```

## 2. 연결 (Claude가 링크를 띄움)

Claude가 `pnpm --filter reels youtube:auth`를 실행하면 Google 링크가 나와요. 열어서 **릴스 채널**을 고르고 허용 → "연결됐어요"가 뜨면 끝. ("확인되지 않은 앱" 경고가 나오면 고급 → 이동 — 내가 만든 앱이라 괜찮아요.)

## 그다음

- 자동 릴스가 만들어지면 Claude가 **비공개**로 올려요. 공개는 YouTube Studio에서 내가 한 번 눌러요 (나중에 hq 버튼으로).
- 첫 영상이 공개 전환이 안 되면(심사 안 된 API 프로젝트 제한) 알려 주세요. 무료 심사 신청을 준비할게요.
