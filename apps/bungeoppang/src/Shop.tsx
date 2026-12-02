import { useEffect, useState } from 'react';
import { CustomerLine } from './Customers.tsx';
import { Fish } from './Fish.tsx';
import { payFor } from './game/economy.ts';
import { LidButton } from './LidButton.tsx';
import { DONENESS_NAME, FILLING_NAME, bakingHint, slotLabel } from './game/labels.ts';
import { addFilling, discard, perfectBonusMs, pickFor, pour, serve, top } from './game/state.ts';
import type { BakeSummary, Filling, GameState, Order, Slot } from './game/types.ts';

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

/** A clock that only ticks while something on screen depends on it. */
function useNow(everyMs: number | null) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (everyMs === null) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(id);
  }, [everyMs]);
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
  // Baking hints need a quick clock; patience bars only need one tick a second.
  const now = useNow(closed ? 500 : game.customers.length > 0 ? 1000 : null);
  const [selected, setSelected] = useState<number[]>([]);
  const [notice, setNotice] = useState<{ text: string; kind: 'sale' | 'warn' } | null>(null);

  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(null), 2400);
    return () => clearTimeout(id);
  }, [notice]);

  const toggle = (id: number) =>
    setSelected((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));

  const onServe = (order: Order) => {
    const chosen = selected.filter((id) => game.tray.some((b) => b.id === id));
    const ids = chosen.length > 0 ? chosen : pickFor(order, game.tray);
    const name = FILLING_NAME[order.filling];
    if (!ids) {
      const have = game.tray.filter(
        (b) => b.filling === order.filling && b.doneness !== 'burnt',
      ).length;
      setNotice({ text: `${name} 붕어빵이 ${order.count - have}개 더 필요해요`, kind: 'warn' });
      return;
    }
    const idSet = new Set(ids);
    const { ok, pay, tip } = payFor(
      order,
      game.tray.filter((b) => idSet.has(b.id)),
    );
    if (!ok) {
      setNotice({ text: `주문과 달라요 · ${name} ${order.count}개를 골라 주세요`, kind: 'warn' });
      return;
    }
    update((g) => serve(g, order.id, ids));
    setSelected([]);
    setNotice({
      text: tip
        ? `+${(pay + tip).toLocaleString('ko-KR')}원 (팁 ${tip}원)`
        : `+${pay.toLocaleString('ko-KR')}원`,
      kind: 'sale',
    });
  };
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
      <CustomerLine customers={game.customers} now={now} onServe={onServe} />
      {notice && (
        <p
          className={`notice notice--${notice.kind}`}
          role={notice.kind === 'warn' ? 'alert' : undefined}
          aria-live={notice.kind === 'sale' ? 'polite' : undefined}
        >
          {notice.text}
        </p>
      )}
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
          <>
            <div className="tray__list">
              {game.tray.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  className="tray__item"
                  aria-pressed={selected.includes(b.id)}
                  onClick={() => toggle(b.id)}
                >
                  <Fish
                    doneness={b.doneness}
                    size={72}
                    label={`${DONENESS_NAME[b.doneness]} ${FILLING_NAME[b.filling]} 붕어빵`}
                  />
                </button>
              ))}
            </div>
            {selected.length > 0 && (
              <div className="tray__actions">
                <span>{selected.length}개 골랐어요 · 손님의 건네기를 눌러요</span>
                <button
                  type="button"
                  className="tray__discard"
                  onClick={() => {
                    update((g) => discard(g, selected));
                    setSelected([]);
                  }}
                >
                  고른 {selected.length}개 버리기
                </button>
              </div>
            )}
          </>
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
