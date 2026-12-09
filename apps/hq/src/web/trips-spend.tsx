import {
  RATE_SOURCE,
  formatDay,
  parseRate,
  parseYen,
  rateUrl,
  spendTotals,
  wonText,
  yenText,
} from '@mingdom/trips';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import type { TripStore } from './trip-store.ts';

const KINDS = ['식사', '교통', '간식', '쇼핑', '입장료'] as const;

/** The ECB rate, fetched once per page load (it changes once a day). */
let ratePromise: Promise<{ rate: number; date: string } | null> | null = null;
const loadRate = () =>
  (ratePromise ??= fetch(rateUrl)
    .then((res) => (res.ok ? res.json() : null))
    .then(parseRate)
    .catch(() => null)
    .then((rate) => {
      // A failed or odd answer is not kept: the next visit tries again (#370).
      if (!rate) ratePromise = null;
      return rate;
    }));

/**
 * 지출 (#355): what we spent that day in yen, the day and trip totals, and a rough won amount.
 * Typing the amount and Enter is the whole job; what it was for is one optional tap.
 */
export function SpendView({ date, store }: { date: string; store: TripStore }) {
  const [amount, setAmount] = useState('');
  const [what, setWhat] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rate, setRate] = useState<{ rate: number; date: string } | null>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let alive = true;
    void loadRate().then((r) => alive && setRate(r));
    return () => {
      alive = false;
    };
  }, []);

  const spends = useMemo(() => store.entries.filter((e) => e.kind === 'spend'), [store.entries]);
  const totals = useMemo(() => spendTotals(spends), [spends]);
  const today = spends.filter((e) => e.scope === date);
  const dayTotal = totals.byDay[date] ?? 0;

  const add = async (e: FormEvent) => {
    e.preventDefault();
    const yen = parseYen(amount);
    if (yen === null) {
      setError('금액은 1엔 이상 숫자로 적어 주세요.');
      return;
    }
    if (busy) return;
    setBusy(true);
    const failed = await store.add({ kind: 'spend', scope: date, title: what, body: String(yen) });
    setBusy(false);
    setError(failed);
    if (!failed) {
      setAmount('');
      setWhat('');
      input.current?.focus();
    }
  };

  const kinds = Object.entries(totals.byKind).sort((a, b) => b[1] - a[1]);
  const top = kinds[0]?.[1] ?? 0;
  const days = Object.entries(totals.byDay).sort(([a], [b]) => a.localeCompare(b));

  return (
    <div className="spend-layout">
      <section className="spend" aria-label="지출">
        <div className="spend__sum">
          <p className="eyebrow">💴 {formatDay(date)} 쓴 돈</p>
          <p className="spend__big">{yenText(dayTotal)}</p>
          {rate && dayTotal > 0 && <p className="spend__won">{wonText(dayTotal, rate.rate)}</p>}
          <p className="spend__trip">
            {`여행 전체 ${yenText(totals.total)}${rate && totals.total > 0 ? ` · ${wonText(totals.total, rate.rate)}` : ''}`}
          </p>
        </div>

        <form className="spend__form" onSubmit={(e) => void add(e)}>
          <div className="trip-chips" role="group" aria-label="무엇에">
            {KINDS.map((k) => (
              <button
                key={k}
                type="button"
                aria-pressed={what === k}
                className={`trip-chip ${what === k ? 'is-active' : ''}`}
                onClick={() => setWhat(what === k ? '' : k)}
              >
                {k}
              </button>
            ))}
          </div>
          <div className="spend__row">
            <input
              ref={input}
              aria-label="금액 (엔)"
              inputMode="numeric"
              placeholder="금액 (엔)"
              value={amount}
              maxLength={14}
              onChange={(e) => setAmount(e.target.value)}
            />
            <button type="submit" disabled={!amount.trim() || busy}>
              적기
            </button>
          </div>
        </form>
        {error && (
          <p className="pack__error" role="alert">
            {error}
          </p>
        )}

        {today.length > 0 ? (
          <ul className="spend__list">
            {today.map((e) => {
              const label = `${e.title || '기타'} · ${yenText(parseYen(e.body) ?? 0)}`;
              return (
                <li key={e.id} className="spend__item">
                  <span>
                    {label}
                    {e.pending && <span className="spend__pending"> · 연결되면 보낼게요</span>}
                  </span>
                  <button
                    type="button"
                    className="pack__del"
                    aria-label={`${e.title || '기타'} ${yenText(parseYen(e.body) ?? 0)} 지우기`}
                    onClick={() => void store.remove(e.id).then(setError)}
                  >
                    ✕
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="trip-muted">이 날 적은 지출이 아직 없어요.</p>
        )}

        {rate && (
          <p className="spend__rate">
            1엔 ≈ {rate.rate.toFixed(2)}원 · {rate.date} 유럽중앙은행 기준{' '}
            <a className="place__cite" href={RATE_SOURCE} target="_blank" rel="noreferrer">
              출처
            </a>
          </p>
        )}
      </section>
      {totals.total > 0 && (
        <section className="spend spend-whole" aria-label="여행 전체 지출">
          <p className="eyebrow">🧾 여행 전체</p>
          <p className="spend__big">{yenText(totals.total)}</p>
          {rate && <p className="spend__won">{wonText(totals.total, rate.rate)}</p>}
          <ul className="spend-whole__kinds">
            {kinds.map(([kind, yen]) => (
              <li key={kind}>
                <span className="spend-whole__name">{kind}</span>
                <span className="spend-whole__bar" aria-hidden>
                  <span style={{ width: `${(yen / top) * 100}%` }} />
                </span>
                <span className="spend-whole__yen">{yenText(yen)}</span>
              </li>
            ))}
          </ul>
          <ul className="spend-whole__days">
            {days.map(([d, yen]) => (
              <li key={d}>
                <span>{formatDay(d)}</span>
                <span>{yenText(yen)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
