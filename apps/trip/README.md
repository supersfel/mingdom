# 엄마랑 나고야 (trip)

나고야·게로 온천 여행 일정과 갈아탈 옵션 카드를 보는 웹앱(PWA). 현황: [PROJECT.md](PROJECT.md)

```bash
pnpm --filter trip dev      # http://127.0.0.1:5175
pnpm --filter trip test
pnpm --filter trip deploy   # Cloudflare Workers 정적 자산
```

일정 데이터는 `src/trip.ts`. 공개 레포라서 예약번호·이름·연락처는 넣지 않는다.
