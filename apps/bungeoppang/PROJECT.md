---
name: 붕어빵 가게
status: 개발 # 기획 | 개발 | 운영 | 중단
url: https://bungeoppang.supersfel.workers.dev
---

# 붕어빵 가게

폴드폰을 붕어빵 틀처럼 접었다 펴서 붕어빵을 굽고 팔아 가게를 키우는 귀여운 게임.

## 현황

- 상태: 개발 (스펙: [SPEC.md](SPEC.md), 마일스톤 "붕어빵 v1")
- 배포: https://bungeoppang.supersfel.workers.dev (Cloudflare Workers 정적 자산, 공개, 무료)
- 스택: 웹앱(PWA), Vite + React + Motion
- 데이터 저장소: 기기 안 `localStorage`만 (서버 없음)
- 무료 한도 메모: Workers 정적 자산 요청은 무료·무제한 (Worker 코드를 거치지 않을 때). Worker를 쓰면 하루 10만 요청

## 지금 되는 것

- 반죽·소·덮기, 뚜껑(버튼 또는 폴드 접기), 굽기 판정, 진열대
- 손님: 맛·개수 주문, 기다림 막대와 표정, 건네기(자동으로 좋은 빵부터 고름 또는 직접 고르기), 팁, 탄 빵 버리기
- 상점: 더 큰 틀(3→5→7칸), 슈크림, 피자 소, 좋은 무쇠 틀, 예쁜 간판. 기록: 오늘 번 돈, 최고 기록, 딱 좋음 비율
- 홈 화면 설치(PWA)와 오프라인 플레이, 효과음(첫 터치 뒤, 끄기 가능), 진동, 동작 줄이기 대응

## 주요 결정

- 2026-12-02: 네이티브 앱 대신 웹앱(PWA). 무료, 바로 확인, 접힘은 화면 크기 변화로 감지 ([ADR 0005](../../docs/decisions/0005-bungeoppang-platform.md))

## 다음 할 일

- 마일스톤 "붕어빵 v1" 이슈 순서대로 (SPEC.md 8번)
