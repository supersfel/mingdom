---
name: 오늘의 릴스
status: 기획
url:
icon: 🎬
---

# 오늘의 릴스

한국 커뮤니티 핫이슈로 릴스를 매일 자동으로 만들어 폰으로 알려 주는 앱.

## 현황

- 상태: 기획
- 배포: 없음
- 스택: Vite + React PWA, Hono Worker, Remotion, Node 파이프라인(이 PC)
- 데이터 저장소: D1(목록·설정), KV(영상)
- 무료 한도 메모: KV 1GB·쓰기 하루 1,000번, D1 5GB. 영상 1개 10~20MB라 최근 40개 정도만 보관

## 주요 결정

- 2026-12-07: 릴스 형식 A(카드)·B(자막 썰)·C(TOP3) 셋 다 (시안 `docs/mockups/reels-v1.html`)
- 2026-12-07: robots.txt가 AI 봇·모든 봇을 막는 출처(디시, 에펨, 인스티즈, 네이트판)는 쓰지 않음 ([ADR 0008](../../docs/decisions/0008-reels-pipeline.md))
- 2026-12-07: 대본은 Claude 예약 작업으로 (추가 비용 없음), 음성은 무료 신경망 음성

## 다음 할 일

- SPEC 7번 단계 이슈들
