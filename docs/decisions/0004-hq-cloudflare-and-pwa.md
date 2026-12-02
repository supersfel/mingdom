# 0004. 대시보드는 Cloudflare 배포 + GitHub 로그인 + PWA

- 상태: 채택 (ADR 0002의 "PC + Tailscale" 부분을 대체)
- 날짜: 2026-12-02

## 배경

사용자는 폰(폴드8)뿐 아니라 노트북에서도 대시보드를 보고 싶어 한다. 폰에서는 앱처럼 쓰고 싶어 하고, 칸반에서 카드를 옮기거나 할 일을 추가하는 등 GitHub에 쓰는 기능도 필요하다. 비용은 0원이어야 한다.

## 결정

- 배포: **Cloudflare Workers 하나**(정적 자산 기능으로 화면까지 함께 서빙). PC가 꺼져 있어도 열린다. 무료.
- 보호: **GitHub 로그인**(OAuth App)으로 하고, 허용 계정은 `supersfel` 하나.
  - Cloudflare Access(Zero Trust)는 무료 플랜 가입 시 결제 수단 요구 여부가 불확실해서 기본값으로 쓰지 않는다.
  - 로그인한 사용자의 GitHub 토큰으로 API를 호출하므로, 별도의 장기 개인 토큰(PAT)을 서버에 둘 필요가 없다.
  - 세션은 암호화된 HttpOnly·Secure·SameSite 쿠키에 보관한다.
- 앱: **PWA**(홈 화면 설치, 전체 화면, 웹 푸시 알림). 스토어 등록이나 APK 설치 없이 자동 업데이트.

## 사용자가 한 번 해야 하는 일

1. Cloudflare 무료 가입
2. PC에서 `wrangler login` (브라우저에서 허용 클릭)
3. GitHub에서 OAuth App 생성 (이름, 홈 URL, 콜백 URL은 Claude가 알려줌)
4. PC에서 OAuth 비밀값을 `wrangler secret put`으로 직접 입력 (채팅으로 보내지 않음)

## 결과

- 로컬 실행(`pnpm --filter hq start`)도 계속 지원한다. 로컬에서는 `gh` 로그인 토큰을 쓴다.
