import { FILLING_NAME } from './game/labels.ts';
import type { Order } from './game/types.ts';

const SKIN = ['#ffd9b8', '#f6c7a0', '#e9b48f', '#ffe3c9'];
const HAIR = ['#3b2a20', '#7a4a2a', '#2c2c3a', '#c47a3a'];
const HATS = [null, '#e0553a', null, '#5a8fff'];

function Face({ variant, mood }: { variant: number; mood: 'happy' | 'okay' | 'upset' }) {
  const v = variant % SKIN.length;
  const hat = HATS[v];
  const mouth =
    mood === 'happy' ? 'M30 46 q6 6 12 0' : mood === 'okay' ? 'M31 47 h10' : 'M30 49 q6 -5 12 0';
  return (
    <svg viewBox="0 0 72 72" width="56" height="56" aria-hidden>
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

export function CustomerLine({
  customers,
  now,
  onServe,
}: {
  customers: Order[];
  now: number;
  onServe: (order: Order) => void;
}) {
  return (
    <section className="customers" aria-label="손님">
      {customers.length === 0 ? (
        <p className="customers__empty">손님을 기다리는 중이에요</p>
      ) : (
        customers.map((c) => {
          const left = Math.max(0, 1 - (now - c.arrivedAt) / c.patienceMs);
          const mood = left > 0.5 ? 'happy' : left > 0.2 ? 'okay' : 'upset';
          const want = `${FILLING_NAME[c.filling]} ${c.count}개`;
          return (
            <article key={c.id} className={`customer customer--${mood}`}>
              <Face variant={c.face} mood={mood} />
              <div className="customer__body">
                <p className="customer__bubble">{want} 주세요</p>
                <div className="patience" aria-hidden>
                  <span style={{ transform: `scaleX(${left})` }} />
                </div>
              </div>
              <button
                type="button"
                className="customer__give"
                aria-label={`${want} 건네기`}
                onClick={() => onServe(c)}
              >
                건네기
              </button>
            </article>
          );
        })
      )}
    </section>
  );
}
