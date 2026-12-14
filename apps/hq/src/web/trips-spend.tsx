import {
  RATE_SOURCE,
  formatDay,
  moneyText,
  parseAmount,
  parseRate,
  parseSpend,
  rateUrl,
  spendBody,
  sumTotals,
  sumValue,
  yenText,
  type Currency,
  type Money,
  type Stay,
  type KnownBooking,
} from '@mingdom/trips';
import { isBooking } from './trips-booking.tsx';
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
const moneyLabel = (m: Money | null) =>
  !m ? '' : m.cur === 'KRW' ? `${m.n.toLocaleString('en-US')}원` : yenText(m.n);

/** 엔/원 switch (사용자 2026-12-14: "원이랑 엔 어떤 걸 적든 상관없게"). Typing 원/엔/만 wins over it. */
function CurrencySwitch({ cur, onChange }: { cur: Currency; onChange: (c: Currency) => void }) {
  return (
    <div className="cur-switch" role="radiogroup" aria-label="통화">
      {(['JPY', 'KRW'] as const).map((c) => (
        <button
          key={c}
          type="button"
          role="radio"
          aria-checked={cur === c}
          className={cur === c ? 'is-on' : ''}
          onClick={() => onChange(c)}
        >
          {c === 'JPY' ? '엔' : '원'}
        </button>
      ))}
    </div>
  );
}

export function SpendView({
  date,
  store,
  stays,
}: {
  date: string;
  store: TripStore;
  stays?: { list: Stay[]; known?: KnownBooking[] } | undefined;
}) {
  const [amount, setAmount] = useState('');
  const [cur, setCur] = useState<Currency>('JPY');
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
  const totals = useMemo(() => sumTotals(spends), [spends]);
  const today = spends.filter((e) => e.scope === date);
  const dayTotal = totals.byDay[date] ?? { jpy: 0, krw: 0 };
  const r = rate?.rate ?? null;
  const day = moneyText(dayTotal, r);
  const whole = moneyText(totals.total, r);
  const empty = (s: { jpy: number; krw: number }) => !s.jpy && !s.krw;

  const add = async (e: FormEvent) => {
    e.preventDefault();
    const money = parseAmount(amount, cur);
    if (!money) {
      setError('금액은 숫자로 적어 주세요. 예: 1200, 12만원, ¥3,500');
      return;
    }
    if (busy) return;
    setBusy(true);
    const failed = await store.add({
      kind: 'spend',
      scope: date,
      title: what,
      body: spendBody(money),
    });
    setBusy(false);
    setError(failed);
    if (!failed) {
      setAmount('');
      setWhat('');
      input.current?.focus();
    }
  };

  // "숙소 · 아파 호텔 …", "항공권 (인천↔나고야 왕복)" → 숙소 / 항공권 so the breakdown reads at a glance
  const merged: Record<string, { jpy: number; krw: number }> = {};
  for (const [k, v] of Object.entries(totals.byKind)) {
    const key = k.split(' · ')[0]!.replace(/\s*\(.*\)$/, '');
    const m = (merged[key] ??= { jpy: 0, krw: 0 });
    m.jpy += v.jpy;
    m.krw += v.krw;
  }
  const kinds = Object.entries(merged).sort((a, b) => sumValue(b[1], r) - sumValue(a[1], r));
  const top = kinds[0] ? sumValue(kinds[0][1], r) : 0;
  const days = Object.entries(totals.byDay).sort(([a], [b]) => a.localeCompare(b));

  return (
    <div className="spend-layout">
      <section className="spend" aria-label="지출">
        <div className="spend__sum">
          <p className="eyebrow">💴 {formatDay(date)} 쓴 돈</p>
          <p className="spend__big">{day.big}</p>
          {day.small && <p className="spend__won">{day.small}</p>}
          <p className="spend__trip">여행 전체 {whole.big}</p>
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
            <CurrencySwitch cur={cur} onChange={setCur} />
            <input
              ref={input}
              aria-label={`금액 (${cur === 'JPY' ? '엔' : '원'})`}
              inputMode="text"
              placeholder={cur === 'JPY' ? '금액 (엔)' : '금액 (원, 12만도 돼요)'}
              value={amount}
              maxLength={16}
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
              const label = `${e.title || '기타'} · ${moneyLabel(parseSpend(e.body))}`;
              return (
                <li key={e.id} className="spend__item">
                  <span>
                    {label}
                    {e.pending && <span className="spend__pending"> · 연결되면 보낼게요</span>}
                  </span>
                  <button
                    type="button"
                    className="pack__del"
                    aria-label={`${e.title || '기타'} ${moneyLabel(parseSpend(e.body))} 지우기`}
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
      <Prepaid store={store} stays={stays} />
      {!empty(totals.total) && (
        <section className="spend spend-whole" aria-label="여행 전체 지출">
          <p className="eyebrow">🧾 여행 전체</p>
          <p className="spend__big">{whole.big}</p>
          {whole.small && <p className="spend__won">{whole.small}</p>}
          <ul className="spend-whole__kinds">
            {kinds.map(([kind, sum]) => (
              <li key={kind}>
                <span className="spend-whole__name">{kind}</span>
                <span className="spend-whole__bar" aria-hidden>
                  <span style={{ width: `${(sumValue(sum, r) / (top || 1)) * 100}%` }} />
                </span>
                <span className="spend-whole__yen">{moneyText(sum, r).big}</span>
              </li>
            ))}
          </ul>
          <ul className="spend-whole__days">
            {days.map(([d, sum]) => (
              <li key={d}>
                <span>{d === 'trip' ? '여행 전 결제' : formatDay(d)}</span>
                <span>{moneyText(sum, r).big}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/**
 * 미리 낸 돈 (사용자 2026-12-14: "비행기값이랑 숙소 지금 예약한 것 정도는 미리 추가해 줄 수 있지
 * 않아?"): the flight and every booking are already listed, only the amount is typed (원 by default).
 * Saved as spend entries on scope 'trip'.
 */
function Prepaid({
  store,
  stays,
}: {
  store: TripStore;
  stays?: { list: Stay[]; known?: KnownBooking[] } | undefined;
}) {
  const paid = store.entries.filter((e) => e.kind === 'spend' && e.scope === 'trip');
  const labels = [
    '항공권 (인천↔나고야 왕복)',
    ...store.entries.filter(isBooking).map((e) => `숙소 · ${e.title}`),
    ...(stays?.known ?? []).flatMap((k) => {
      const s = stays?.list.find((x) => x.id === k.stayId);
      return s ? [`숙소 · ${s.name}`] : [];
    }),
  ];
  const todo = [...new Set(labels)].filter((l) => !paid.some((e) => e.title === l));
  return (
    <section className="spend prepaid" aria-label="미리 낸 돈">
      <p className="eyebrow">✈️ 미리 낸 돈 (여행 전 결제)</p>
      {paid.length > 0 && (
        <ul className="spend__list">
          {paid.map((e) => (
            <li key={e.id} className="spend__item">
              <span>
                {e.title || '기타'} · {moneyLabel(parseSpend(e.body))}
              </span>
              <button
                type="button"
                className="pack__del"
                aria-label={`${e.title || '기타'} 지우기`}
                onClick={() => void store.remove(e.id)}
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}
      {todo.map((l) => (
        <PrepaidRow key={l} label={l} store={store} />
      ))}
    </section>
  );
}

function PrepaidRow({ label, store }: { label: string; store: TripStore }) {
  const [amount, setAmount] = useState('');
  const [cur, setCur] = useState<Currency>('KRW');
  const [error, setError] = useState<string | null>(null);
  const save = async (e: FormEvent) => {
    e.preventDefault();
    const money = parseAmount(amount, cur);
    if (!money) return setError('금액을 숫자로 적어 주세요. 예: 41만 4천, 207004');
    setError(
      await store.add({ kind: 'spend', scope: 'trip', title: label, body: spendBody(money) }),
    );
  };
  return (
    <form className="prepaid__row" onSubmit={(e) => void save(e)} aria-label={label}>
      <span className="prepaid__name">{label}</span>
      <div className="spend__row">
        <CurrencySwitch cur={cur} onChange={setCur} />
        <input
          aria-label={`${label} 금액`}
          inputMode="text"
          placeholder="얼마였나요?"
          value={amount}
          maxLength={16}
          onChange={(e) => setAmount(e.target.value)}
        />
        <button type="submit" disabled={!amount.trim()}>
          넣기
        </button>
      </div>
      {error && (
        <p className="pack__error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
