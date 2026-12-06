# reels — 오늘의 릴스 파이프라인

핫이슈로 세로 릴스(1080×1920, 30fps)를 만드는 Node + Remotion 파이프라인. 이 PC에서 돈다. 스펙: [SPEC.md](SPEC.md)

```powershell
pnpm --filter reels test
pnpm --filter reels render:sample   # out/hello.mp4
pnpm --filter reels studio          # 브라우저에서 영상 미리보기
```

첫 렌더 때 Remotion이 Chrome Headless Shell(약 130MB)을 받는다. Remotion은 개인 무료 라이선스.
