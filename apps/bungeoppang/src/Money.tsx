import { useCountUp } from './useCountUp.ts';

export const won = (n: number) => `${n.toLocaleString('ko-KR')}원`;

/** Today's earnings against today's goal: a thin bar under the money. */
export function GoalBar({ earned, goal, hit }: { earned: number; goal: number; hit: boolean }) {
  const part = goal > 0 ? Math.min(1, earned / goal) : 1;
  return (
    <p
      className={`goal ${hit ? 'goal--hit' : ''}`}
      aria-label={
        hit ? `오늘 목표 달성 ${won(earned)}` : `오늘 목표 ${won(goal)} 중 ${won(earned)}`
      }
    >
      <span className="goal__text" aria-hidden>
        {hit ? `목표 달성 · ${won(earned)}` : `오늘 ${won(earned)} / ${won(goal)}`}
      </span>
      <span className="goal__bar" aria-hidden>
        <span style={{ transform: `scaleX(${hit ? 1 : part})` }} />
      </span>
    </p>
  );
}

/** From seven digits on, the badge no longer fits beside the menu buttons at full size (#1135). */
const LONG_MONEY = 1_000_000;

export function MoneyBadge({ money }: { money: number }) {
  const shown = useCountUp(money);
  const debt = money < 0;
  return (
    <p
      className={`money ${debt ? 'money--debt' : ''} ${money >= LONG_MONEY ? 'money--long' : ''}`}
      aria-label={`가진 돈 ${won(money)}${debt ? ' (빚)' : ''}`}
    >
      <span className="money__coin" aria-hidden>
        ₩
      </span>
      <span aria-hidden>{won(shown)}</span>
      {debt && (
        <span className="money__debt" aria-hidden>
          빚
        </span>
      )}
    </p>
  );
}
