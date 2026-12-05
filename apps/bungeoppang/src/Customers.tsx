import { useRef } from 'react';
import { REGULAR_NAMES, regularLevel } from './game/regulars.ts';
import { Bun } from './art/Bun.tsx';
import { FILLING_NAME } from './game/labels.ts';
import type { Filling, Order } from './game/types.ts';

const SKIN = ['#ffd9b8', '#f6c7a0', '#e9b48f', '#ffe3c9'];
const HAIR = ['#3b2a20', '#7a4a2a', '#2c2c3a', '#c47a3a'];
const HATS = [null, '#e0553a', null, '#5a8fff'];

type Mood = 'happy' | 'okay' | 'upset';

/** What a picky customer says about the crispy edge. */
export const EDGE_WISH = { with: '테두리 바삭', without: '테두리 없이' } as const;

export function Face({ variant, mood }: { variant: number; mood: Mood }) {
  const v = Math.abs(variant) % SKIN.length;
  const hat = HATS[v];
  const mouth =
    mood === 'happy' ? 'M30 46 q6 6 12 0' : mood === 'okay' ? 'M31 47 h10' : 'M30 49 q6 -5 12 0';
  return (
    <svg className="ticket__face" viewBox="0 0 72 72" aria-hidden focusable="false">
      <circle cx="36" cy="40" r="26" fill={SKIN[v]} />
      <path d="M12 36 q4 -24 24 -24 q20 0 24 24 q-10 -10 -24 -10 q-14 0 -24 10z" fill={HAIR[v]} />
      {hat && <path d="M14 22 q22 -20 44 0 z" fill={hat} />}
      <circle cx="27" cy="38" r="3" fill="#2b1d16" />
      <circle cx="45" cy="38" r="3" fill="#2b1d16" />
      <ellipse cx="22" cy="46" rx="4.5" ry="2.6" fill="#ff8c7a" opacity="0.5" />
      <ellipse cx="50" cy="46" rx="4.5" ry="2.6" fill="#ff8c7a" opacity="0.5" />
      <path d={mouth} fill="none" stroke="#2b1d16" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}

/** One dot per filling, for the "more waiting" chip. */
const FILLING_DOT: Record<Filling, string> = {
  redBean: '#9a4331',
  custard: '#f2c14e',
  sweetPotato: '#e8a33c',
  choco: '#5a3420',
  pizza: '#e8705a',
  cheese: '#f8dc72',
  pumpkin: '#f0a020',
  greenTea: '#8fbf6a',
};

/** Tickets that fit side by side on the mold; the rest wait off to the right. */
const SHOWN = 3;

/** Customers' orders, clipped to the top of the mold like paper tickets. Tap one to hand over breads. */
export function CustomerLine({
  customers,
  now,
  onServe,
  regulars,
  say,
}: {
  customers: Order[];
  now: number;
  onServe: (order: Order) => void;
  /** What the customer who just left said (a speech bubble by the tickets). */
  say?: { key: number; face: number; text: string; angry: boolean } | null | undefined;
  /** Visits per customer face, to show who is a regular. */
  regulars?: number[] | undefined;
}) {
  const line = useRef<HTMLDivElement>(null);
  const more = customers.length - SHOWN;
  const hidden = customers.slice(SHOWN);
  // Next tickets slide in; past the end, back to the first.
  const seeMore = () => {
    const el = line.current;
    if (!el) return;
    const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 4;
    el.scrollTo({ left: atEnd ? 0 : el.scrollLeft + el.clientWidth * 0.75, behavior: 'smooth' });
  };
  return (
    <section className="line" aria-label="손님">
      <div className="tickets" ref={line}>
        {customers.length === 0 ? (
          <p className="tickets__empty">손님을 기다리는 중이에요</p>
        ) : (
          customers.map((c, i) => {
            const left = Math.max(0, 1 - (now - c.arrivedAt) / c.patienceMs);
            const mood: Mood = left > 0.5 ? 'happy' : left > 0.2 ? 'okay' : 'upset';
            const want = `${FILLING_NAME[c.filling]} ${c.count}개`;
            const level = regularLevel(regulars?.[c.face] ?? 0);
            const edge = c.edge ? EDGE_WISH[c.edge] : null;
            const asked = `${level > 0 ? `단골 ${REGULAR_NAMES[c.face] ?? ''} · ` : ''}${c.bulk ? '단체 주문 · ' : ''}${edge ? `${want} · ${edge}` : want}`;
            return (
              <button
                key={c.id}
                type="button"
                className={`ticket ticket--${mood} ${c.bulk ? 'ticket--bulk' : ''}`}
                style={{ rotate: `${(i % 2 ? 3 : -3) + (i === 2 ? 1 : 0)}deg` }}
                aria-label={`${asked} 건네기`}
                onClick={() => onServe(c)}
              >
                <span className="ticket__clip" aria-hidden />
                <Face variant={c.face} mood={mood} />
                <span className="ticket__art" aria-hidden>
                  <Bun look="perfect" filling={c.filling} />
                  <b>×{c.count}</b>
                </span>
                <span className="ticket__want">{FILLING_NAME[c.filling]}</span>
                {level > 0 && (
                  <span className="ticket__regular" aria-hidden>
                    {'♥'.repeat(level)}
                  </span>
                )}
                {edge && (
                  <span className={`ticket__edge ticket__edge--${c.edge}`} aria-hidden>
                    {c.edge === 'with' ? '바삭' : '무테'}
                  </span>
                )}
                {c.bulk && (
                  <span className="ticket__bulk" aria-hidden>
                    단체
                  </span>
                )}
                <span className="patience" aria-hidden>
                  <span style={{ transform: `scaleX(${left})` }} />
                </span>
              </button>
            );
          })
        )}
      </div>
      {say && (
        <div key={say.key} className="say" aria-live="polite">
          <Face variant={say.face} mood={say.angry ? 'upset' : 'happy'} />
          <p>{say.text}</p>
        </div>
      )}
      {more > 0 && (
        <button
          type="button"
          className="tickets__more"
          aria-label={`줄 선 손님 ${more}명 더 보기`}
          title={hidden.map((c) => `${FILLING_NAME[c.filling]} ${c.count}개`).join(', ')}
          onClick={seeMore}
        >
          <span aria-hidden>
            {hidden.slice(0, 6).map((c) => (
              <i key={c.id} style={{ boxShadow: `inset 0 0 0 3px ${FILLING_DOT[c.filling]}` }}>
                {c.count}
              </i>
            ))}
          </span>
        </button>
      )}
    </section>
  );
}
