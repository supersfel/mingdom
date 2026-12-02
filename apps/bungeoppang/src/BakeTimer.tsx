import { bakeGauge, PERFECT_FROM_MS } from './game/bake.ts';

const pct = (x: number) => `${Math.round(x * 10000) / 100}%`;

/** The baking timer: seconds since the lid closed and a bar showing when to open it. */
export function BakeTimer({
  elapsedMs,
  bonusMs,
  unitMs = PERFECT_FROM_MS,
}: {
  elapsedMs: number;
  bonusMs: number;
  /** When the perfect window opens with the current fire. */
  unitMs?: number;
}) {
  const g = bakeGauge(elapsedMs, bonusMs, unitMs);
  let hint: string;
  if (g.doneness === 'raw') {
    hint = `딱 좋음까지 ${Math.ceil(g.untilPerfectMs / 1000)}초`;
  } else if (g.doneness === 'perfect') {
    hint = '지금 열면 딱 좋아요!';
  } else if (g.doneness === 'overdone') {
    hint = '조금씩 타요…';
  } else {
    hint = '타고 있어요! 얼른 열어요';
  }
  return (
    <div className="timer" role="timer" aria-label="굽기 타이머" data-zone={g.doneness}>
      <span className="timer__sec">{g.seconds}초</span>
      <div className="timer__bar" aria-hidden>
        <span
          className="timer__perfect"
          style={{ left: pct(g.perfectFrom), width: pct(g.perfectTo - g.perfectFrom) }}
        />
        <span className="timer__needle" style={{ left: pct(g.at) }} />
      </div>
      <span className="timer__hint">{hint}</span>
    </div>
  );
}
