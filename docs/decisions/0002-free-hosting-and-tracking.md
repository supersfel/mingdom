# 0002. 할 일 관리와 무료 호스팅 원칙

- 상태: 채택
- 날짜: 2026-12-02

## 배경

사용자는 폰에서 작업 진행 상황을 보고 싶어 한다. 비용은 상업화 전까지 무조건 0원이어야 한다.

## 결정

- 할 일: **GitHub Issues + Projects 보드**. PR과 자동 연결되고 폰 GitHub 앱으로 볼 수 있으며 무료. Jira는 1인 사용에 과하고, Notion은 코드와 상태가 어긋나기 쉬워 쓰지 않는다.
- 앱 정보: 레포 안 `apps/<name>/PROJECT.md`. 코드와 함께 PR로 갱신된다.
- 대시보드(`apps/hq`, 추후): GitHub API와 `PROJECT.md`를 읽어 보여준다. 별도 DB 없음. (ADR 0004에서 변경: Cloudflare 배포 + GitHub 로그인 보호)
- 공개 서비스가 생기면 Cloudflare Pages/Workers + D1 무료 플랜을 기본으로 한다 (휴면 정지 없음, 카드 등록 불필요).

## 결과

- 유료가 필요한 순간에는 Claude가 멈추고 사용자에게 묻는다.
