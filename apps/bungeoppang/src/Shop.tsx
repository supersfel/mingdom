import { useEffect, useState } from 'react';
import { Fish } from './Fish.tsx';
import { LidButton } from './LidButton.tsx';
import { DONENESS_NAME, FILLING_NAME, bakingHint, slotLabel } from './game/labels.ts';
import { addFilling, perfectBonusMs, pour, top } from './game/state.ts';
import type { BakeSummary, Filling, GameState, Slot } from './game/types.ts';

const FILLING_COLOR: Record<Filling, string> = {
  redBean: 'var(--red-bean)',
  custard: '#f5c84c',
  pizza: '#e0553a',
};

/** One step forward for a slot: batter → filling → top. */
export function stepSlot(g: GameState, i: number, filling: Filling): GameState {
  const slot = g.mold.slots[i];
  if (!slot) return g;
  if (slot.stage === 'empty') return pour(g, i);
  if (slot.stage === 'batter') return addFilling(g, i, filling);
  if (slot.stage === 'filled') return top(g, i);
  return g;
}

function useNow(active: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, [active]);
  return now;
}

function bakeMessage(b: BakeSummary): string {
  const extras = [
    b.raw && `덜 익음 ${b.raw}개`,
    b.overdone && `조금 탐 ${b.overdone}개`,
    b.burnt && `탐 ${b.burnt}개`,
    b.wasted && `덜 덮어서 버림 ${b.wasted}개`,
  ].filter(Boolean);
  const head = b.perfect ? `딱 좋게 ${b.perfect}개 구웠어요!` : '이번엔 아쉬워요';
  return [head, ...extras].join(' · ');
}

export function Shop({
  game,
  update,
  wide,
  canDetect,
  onLid,
}: {
  game: GameState;
  update: (change: (g: GameState) => GameState) => void;
  wide: boolean;
  canDetect: boolean;
  onLid: (closed: boolean) => void;
}) {
  const [filling, setFilling] = useState<Filling>('redBean');
  const closed = game.mold.closedAt !== null;
  const now = useNow(closed);
  const slots = game.mold.slots;
  const hasAny = slots.some((s) => s.stage !== 'empty');
  const allTopped = hasAny && slots.every((s) => s.stage === 'empty' || s.stage === 'topped');

  let message: string;
  if (closed) {
    message = `굽는 중 · ${bakingHint(now - (game.mold.closedAt ?? now), perfectBonusMs(game))}`;
  } else if (game.lastBake && !hasAny) {
    message = bakeMessage(game.lastBake);
  } else if (!hasAny) {
    message = '칸을 눌러 반죽을 부어요';
  } else if (allTopped) {
    message = canDetect ? '다 덮었어요! 폰을 접어서 구워요' : '다 덮었어요! 뚜껑을 닫아 구워요';
  } else {
    message = '한 번 더 누르면 소를, 또 누르면 반죽을 덮어요';
  }

  return (
    <div className="shop">
      <p className={`status ${closed ? 'is-baking' : ''}`} role="status">
        {message}
      </p>

      <div className={`mold ${wide ? 'mold--wide' : ''} ${closed ? 'is-closed' : ''}`}>
        <div className="plate plate--bottom">
          {slots.map((slot, i) => (
            <SlotButton
              key={i}
              index={i}
              slot={slot}
              disabled={closed}
              onTap={() => update((g) => stepSlot(g, i, filling))}
            />
          ))}
        </div>
        {wide && (
          <div className="plate plate--lid" aria-hidden>
            {slots.map((_, i) => (
              <span key={i} className="cavity cavity--lid" />
            ))}
            <span className="handle" />
          </div>
        )}
        {closed && (
          <div className="steam" aria-hidden>
            <span />
            <span />
            <span />
            <p className="sizzle">지글지글</p>
          </div>
        )}
      </div>

      <div className="tools">
        <div className="fillings" role="radiogroup" aria-label="소 고르기">
          {(['redBean', 'custard', 'pizza'] as const).map((f) => {
            const locked = !game.unlocked.includes(f);
            return (
              <button
                key={f}
                type="button"
                role="radio"
                aria-checked={filling === f}
                disabled={locked || closed}
                className={`filling ${filling === f ? 'is-active' : ''}`}
                onClick={() => setFilling(f)}
              >
                <span
                  className="filling__dot"
                  style={{ background: FILLING_COLOR[f] }}
                  aria-hidden
                />
                {FILLING_NAME[f]}
                {locked && <span className="filling__lock"> · 상점</span>}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          className="fill-all"
          disabled={closed || (hasAny && allTopped)}
          onClick={() =>
            update((g) => g.mold.slots.reduce((acc, _, i) => stepSlot(acc, i, filling), g))
          }
        >
          한 번에 채우기
        </button>
      </div>

      <LidButton
        closed={closed}
        canDetect={canDetect}
        disabled={!closed && !hasAny}
        onToggle={onLid}
      />

      <section className="tray" aria-label="진열대">
        <h2>
          진열대 <span className="tray__count">{game.tray.length}개</span>
        </h2>
        {game.tray.length === 0 ? (
          <p className="tray__empty">아직 구운 붕어빵이 없어요</p>
        ) : (
          <div className="tray__list">
            {game.tray.map((b) => (
              <span key={b.id} className="tray__item">
                <Fish
                  doneness={b.doneness}
                  size={72}
                  label={`${DONENESS_NAME[b.doneness]} ${FILLING_NAME[b.filling]} 붕어빵`}
                />
              </span>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function SlotButton({
  index,
  slot,
  disabled,
  onTap,
}: {
  index: number;
  slot: Slot;
  disabled: boolean;
  onTap: () => void;
}) {
  return (
    <button
      type="button"
      className={`cavity cavity--${slot.stage}`}
      aria-label={`${index + 1}번 칸: ${slotLabel(slot)}`}
      disabled={disabled}
      onClick={onTap}
    >
      {slot.stage !== 'empty' && (
        <span className="cavity__batter" key={slot.stage === 'topped' ? 'top' : 'base'}>
          <Fish doneness="batter" size={120} face={false} />
        </span>
      )}
      {slot.stage === 'filled' && (
        <span className="cavity__filling" style={{ background: FILLING_COLOR[slot.filling] }} />
      )}
    </button>
  );
}
