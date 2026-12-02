import { useCountUp } from './useCountUp.ts';

export const won = (n: number) => `${n.toLocaleString('ko-KR')}원`;

export function MoneyBadge({ money }: { money: number }) {
  const shown = useCountUp(money);
  return (
    <p className="money" aria-label={`가진 돈 ${won(money)}`}>
      <span className="money__coin" aria-hidden>
        ₩
      </span>
      {won(shown)}
    </p>
  );
}
