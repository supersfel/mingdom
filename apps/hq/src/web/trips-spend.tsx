import {
  RATE_SOURCE,
  formatDay,
  localDate,
  matchPrepaid,
  moneyText,
  moneyLine,
  paidMoney,
  parseAmount,
  parseRate,
  parseSpend,
  prepaidLabel,
  rateUrl,
  spendBody,
  sumTotals,
  sumValue,
  type Currency,
  type Money,
  type PaidAmount,
  type TripBooking,
  type BookingView,
} from '@mingdom/trips';
import { useBookings } from './trips-booking.tsx';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import type { TripStore } from './trip-store.ts';
import { dropDraft, hasDraft, useDraft } from './trips-draft.ts';
import { EntryStatus } from './trips-entry-status.tsx';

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
/** 원 first, yen in brackets (사용자 2026-12-14: "엔으로 입력해도 눈으로 볼 땐 원으로"). */
const moneyLabel = (m: Money | null, rate: number | null) => (m ? moneyLine(m, rate) : '');

/**
 * An amount box with its currency at the end (사용자 2026-12-14: "원이랑 엔 어떤 걸 적든 상관없게").
 * Tap the 엔/원 at the end to switch; typing 원, 만, ₩ or 엔 decides by itself.
 */
function AmountField({
  value,
  onChange,
  cur,
  onCur,
  label,
  placeholder,
  inputRef,
  autoFocus,
}: {
  value: string;
  onChange: (v: string) => void;
  cur: Currency;
  onCur: (c: Currency) => void;
  label: string;
  placeholder: string;
  inputRef?: React.Ref<HTMLInputElement>;
  autoFocus?: boolean;
}) {
  const shown = parseAmount(value, cur)?.cur ?? cur;
  const name = shown === 'JPY' ? '엔' : '원';
  return (
    <div className="amount">
      <input
        ref={inputRef}
        aria-label={label}
        inputMode="text"
        placeholder={placeholder}
        value={value}
        maxLength={16}
        autoFocus={autoFocus}
        onChange={(e) => onChange(e.target.value)}
      />
      <button
        type="button"
        className="amount__cur"
        aria-label={`${name}로 적는 중, 눌러서 ${name === '엔' ? '원' : '엔'}으로 바꾸기`}
        onClick={() => onCur(shown === 'JPY' ? 'KRW' : 'JPY')}
      >
        {name}
        <span aria-hidden>⇄</span>
      </button>
    </div>
  );
}

export function SpendView({
  store,
  bookings = [],
}: {
  store: TripStore;
  bookings?: TripBooking[];
}) {
  const [amount, setAmount, clearAmount] = useDraft(`${store.id}:spend:amount`, '');
  // Kept with the amount: 12000 typed in won must not come back as yen (#746).
  const [cur, setCur] = useDraft<Currency>(`${store.id}:spend:cur`, 'JPY');
  const [what, setWhat, clearWhat] = useDraft(`${store.id}:spend:what`, '');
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

  // Prepaid bookings not typed yet count at their estimate (사용자 2026-12-14), marked 예상.
  const views = useBookings(store, bookings);
  const real = useMemo(() => store.entries.filter((e) => e.kind === 'spend'), [store.entries]);
  const typed = useMemo(() => matchPrepaid(views, real.filter(isPrepaid)), [views, real]);
  // Known from the confirmation mail (사용자 2026-12-15 기차): counts as paid, not 예상.
  const known = views.filter((b) => b.paid && !typed.has(b.key));
  const guessed = views.filter((b) => !b.paid && b.estimate && !typed.has(b.key));
  const spends = useMemo(
    () => [
      // Under the booking's own name, so the breakdown says 버스투어 whatever I called it.
      ...real.map((e) => {
        const b = views.find((v) => typed.get(v.key) === e);
        return b ? { ...e, title: prepaidLabel(b) } : e;
      }),
      ...known.map((b) => ({
        kind: 'spend' as const,
        scope: 'trip',
        title: prepaidLabel(b),
        body: paidMoney(b.paid!).cur === 'KRW' ? `₩${b.paid!.krw}` : String(b.paid!.jpy),
      })),
      ...guessed.map((b) => ({
        kind: 'spend' as const,
        scope: 'trip',
        title: prepaidLabel(b),
        body: `₩${b.estimate!.krw}`,
      })),
    ],
    [real, views, typed, guessed, known],
  );
  const totals = useMemo(() => sumTotals(spends), [spends]);
  // No day tabs (사용자 2026-12-14): a spend goes on the day I write it, and all of them stack below.
  const date = localDate();
  const log = real
    .map((e, i) => ({ e, i }))
    .filter(({ e }) => e.scope !== 'trip')
    .sort((a, b) => b.e.scope.localeCompare(a.e.scope) || b.i - a.i)
    .map(({ e }) => e);
  const logDays = [...new Set(log.map((e) => e.scope))];
  // Card payments made before the trip belong in the history too (사용자 2026-12-16 "카드결제가 내역에
  // 안 나오지, 기차 예약도 했는데", #539): by the day they were paid, newest first.
  const paidLog = useMemo(() => prepaidHistory(views, real), [views, real]);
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
      clearAmount();
      clearWhat();
      dropDraft(`${store.id}:spend:cur`);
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
          <p className="eyebrow">💴 오늘 쓴 돈</p>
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
            <AmountField
              inputRef={input}
              label="금액"
              placeholder="얼마 썼어요?"
              value={amount}
              onChange={setAmount}
              cur={cur}
              onCur={setCur}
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

        {logDays.length === 0 && paidLog.length === 0 && (
          <p className="trip-muted">적은 지출이 날짜별로 여기 쌓여요.</p>
        )}
        {logDays.map((d) => (
          <div key={d} className="feed__day">
            <h3 className="feed__date">
              {d === date ? `오늘 · ${formatDay(d)}` : formatDay(d)}
              <span>{moneyText(totals.byDay[d] ?? { jpy: 0, krw: 0 }, r).big}</span>
            </h3>
            <ul className="spend__list">
              {log
                .filter((e) => e.scope === d)
                .map((e) => {
                  const label = `${e.title || '기타'} · ${moneyLabel(parseSpend(e.body), r)}`;
                  return (
                    <li key={e.id} className="spend__item">
                      <span>
                        {label}
                        <EntryStatus entry={e} store={store} />
                      </span>
                      <button
                        type="button"
                        className="pack__del"
                        aria-label={`${e.title || '기타'} ${moneyLabel(parseSpend(e.body), r)} 지우기`}
                        onClick={() => void store.remove(e.id).then(setError)}
                      >
                        ✕
                      </button>
                    </li>
                  );
                })}
            </ul>
          </div>
        ))}

        {paidLog.length > 0 && (
          <div className="feed__day">
            <h3 className="feed__date">
              여행 전 결제
              <span>{moneyText(totals.byDay.trip ?? { jpy: 0, krw: 0 }, r).big}</span>
            </h3>
            <ul className="spend__list paylog" aria-label="여행 전 결제">
              {paidLog.map((p) => (
                <li key={p.key} className="spend__item paylog__item">
                  <span className="paylog__icon" aria-hidden>
                    {p.icon}
                  </span>
                  <span className="paylog__text">
                    <b>{p.what}</b>
                    <small>
                      {p.on
                        ? `${formatDay(p.on)}${p.on > date ? ' 결제 예정' : ''}`
                        : '결제일 모름'}
                      {p.guess && ' · 예상'}
                    </small>
                  </span>
                  <span className="paylog__amt">{moneyLabel(p.money, r)}</span>
                </li>
              ))}
            </ul>
          </div>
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
      <Prepaid store={store} bookings={bookings} rate={r} />
      {!empty(totals.total) && (
        <section className="spend spend-whole" aria-label="여행 전체 지출">
          <p className="eyebrow">🧾 여행 전체</p>
          <p className="spend__big">{whole.big}</p>
          {whole.small && <p className="spend__won">{whole.small}</p>}
          {guessed.length > 0 && (
            <p className="spend__guess">
              {guessed.map((b) => b.what.replace(/\s*\(.*\)$/, '')).join('·')} 금액은 예상이에요
            </p>
          )}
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
 * 미리 낸 돈 (사용자 2026-12-14: "미리 낸 돈도 너가 알잖아"): every booking I know about is already a
 * row (flight, hotels); only the amount is typed, once, in 원 by default. Anything else (보험, eSIM)
 * is one more row. Saved as spend entries on scope 'trip'.
 */
const ICON = { flight: '✈️', stay: '🏨', train: '🚄', tour: '🚌', other: '🎫' } as const;

interface Paid {
  key: string;
  icon: string;
  what: string;
  money: Money;
  /** The day it was (or will be) charged, if known. */
  on: string | null;
  guess: boolean;
}

/**
 * Every payment made before the trip, for the history (#539): what I typed wins, then the amount from
 * the confirmation mail, then the estimate (marked 예상). Dated ones newest first, undated last.
 */
function prepaidHistory(
  views: BookingView[],
  real: { id: string; scope: string; title: string; body: string; created_at?: string }[],
): Paid[] {
  const typedOn = (e: { created_at?: string }) =>
    e.created_at && !Number.isNaN(Date.parse(e.created_at))
      ? localDate(new Date(e.created_at))
      : null;
  const prepaid = real.filter(isPrepaid);
  const mine = matchPrepaid(views, prepaid);
  const out: Paid[] = [];
  for (const b of views) {
    const entry = mine.get(b.key);
    const typed = entry ? parseSpend(entry.body) : null;
    const money: Money | null =
      typed ?? (b.paid ? paidMoney(b.paid) : b.estimate ? { cur: 'KRW', n: b.estimate.krw } : null);
    if (!money) continue;
    out.push({
      key: b.key,
      icon: ICON[b.kind],
      what: b.kind === 'other' ? b.title : b.what,
      money,
      on: (entry && typedOn(entry)) ?? b.paid?.on ?? b.estimate?.on ?? null,
      guess: !typed && !b.paid,
    });
  }
  const used = new Set(mine.values());
  for (const e of prepaid) {
    if (used.has(e)) continue;
    const money = parseSpend(e.body);
    if (money)
      out.push({
        key: e.id,
        icon: '🧾',
        what: e.title || '기타',
        money,
        on: typedOn(e),
        guess: false,
      });
  }
  return out.sort((a, b) => (a.on && b.on ? b.on.localeCompare(a.on) : a.on ? -1 : b.on ? 1 : 0));
}
const isPrepaid = (e: { scope: string }) => e.scope === 'trip';

function Prepaid({
  store,
  bookings,
  rate,
}: {
  store: TripStore;
  bookings: TripBooking[];
  rate: number | null;
}) {
  const list = useBookings(store, bookings);
  const paid = store.entries.filter((e) => e.kind === 'spend' && isPrepaid(e));
  const mine = matchPrepaid(list, paid);
  const used = new Set(mine.values());
  const rows = list.map((b) => ({
    key: b.key,
    icon: ICON[b.kind],
    what: b.kind === 'other' ? b.title : b.what,
    sub: b.kind === 'other' ? '' : b.title,
    label: prepaidLabel(b),
    estimate: b.estimate,
    paid: b.paid,
  }));
  const extra = paid.filter((e) => !used.has(e));
  const [adding, setAdding] = useState(() => hasDraft(`${store.id}:prepaid-new`));
  return (
    <section className="spend prepaid" aria-label="미리 낸 돈">
      <p className="eyebrow">미리 낸 돈</p>
      <ul className="prepaid__list">
        {rows.map((r) => (
          <PrepaidRow
            key={r.key}
            icon={r.icon}
            what={r.what}
            sub={r.sub}
            label={r.label}
            estimate={r.estimate}
            paid={r.paid}
            entry={mine.get(r.key)}
            rate={rate}
            store={store}
          />
        ))}
        {extra.map((e) => (
          <PrepaidRow
            key={e.id}
            icon="🧾"
            what={e.title || '기타'}
            sub=""
            label={e.title}
            entry={e}
            store={store}
            rate={rate}
          />
        ))}
      </ul>
      {adding ? (
        <PrepaidNew store={store} onDone={() => setAdding(false)} />
      ) : (
        <button type="button" className="prepaid__add" onClick={() => setAdding(true)}>
          + 다른 것 (보험, 유심 등)
        </button>
      )}
    </section>
  );
}

function PrepaidRow({
  icon,
  what,
  sub,
  label,
  entry,
  store,
  estimate,
  paid,
  rate,
}: {
  rate: number | null;
  icon: string;
  what: string;
  sub: string;
  label: string;
  estimate?: { krw: number; basis: string } | undefined;
  paid?: PaidAmount | undefined;
  entry: { id: string; body: string } | undefined;
  store: TripStore;
}) {
  const key = `${store.id}:prepaid:${label}`;
  const [open, setOpen] = useState(() => hasDraft(key));
  const [{ amount, cur }, setMoney, clearMoney] = useDraft(key, {
    amount: '',
    cur: 'KRW' as Currency,
  });
  const [error, setError] = useState<string | null>(null);
  const save = async (e: FormEvent) => {
    e.preventDefault();
    const money = parseAmount(amount, cur);
    if (!money) return setError('숫자로 적어 주세요. 예: 41만 4천, 207004');
    const err = await store.add({
      kind: 'spend',
      scope: 'trip',
      title: label,
      body: spendBody(money),
    });
    setError(err);
    if (!err) {
      setOpen(false);
      clearMoney();
    }
  };
  return (
    <li className="prepaid__item">
      <div className="prepaid__line">
        <span className="prepaid__icon" aria-hidden>
          {icon}
        </span>
        <span className="prepaid__text">
          <b>{what}</b>
          {sub && <small>{sub}</small>}
        </span>
        {entry ? (
          <span className="prepaid__amt">
            {moneyLabel(parseSpend(entry.body), rate)}
            <button
              type="button"
              className="pack__del"
              aria-label={`${what} 금액 지우기`}
              onClick={() => void store.remove(entry.id)}
            >
              ✕
            </button>
          </span>
        ) : paid ? (
          <span className="prepaid__amt">{moneyLabel(paidMoney(paid), rate)}</span>
        ) : (
          !open &&
          (estimate ? (
            <span className="prepaid__amt prepaid__amt--guess">
              약 {estimate.krw.toLocaleString('en-US')}원
              <button
                type="button"
                className="prepaid__ask"
                aria-label={`${what} 실제 금액 넣기`}
                onClick={() => setOpen(true)}
              >
                고치기
              </button>
            </span>
          ) : (
            <button
              type="button"
              className="prepaid__ask"
              aria-label={`${what} 금액 넣기`}
              onClick={() => setOpen(true)}
            >
              금액 넣기
            </button>
          ))
        )}
      </div>
      {!entry && paid && <p className="prepaid__basis">{paid.basis}</p>}
      {!entry && !paid && estimate && <p className="prepaid__basis">예상 · {estimate.basis}</p>}
      {open && !entry && (
        <form className="spend__row" onSubmit={(e) => void save(e)} aria-label={`${what} 금액`}>
          <AmountField
            label={`${what} 금액`}
            placeholder={estimate ? '결제한 금액' : '얼마였어요?'}
            value={amount}
            onChange={(v) => setMoney((m) => ({ ...m, amount: v }))}
            cur={cur}
            onCur={(c) => setMoney((m) => ({ ...m, cur: c }))}
            autoFocus
          />
          <button type="submit" disabled={!amount.trim()}>
            저장
          </button>
        </form>
      )}
      {error && (
        <p className="pack__error" role="alert">
          {error}
        </p>
      )}
    </li>
  );
}

function PrepaidNew({ store, onDone }: { store: TripStore; onDone: () => void }) {
  const [{ name, amount, cur }, setItem, clearItem] = useDraft(`${store.id}:prepaid-new`, {
    name: '',
    amount: '',
    cur: 'KRW' as Currency,
  });
  const [error, setError] = useState<string | null>(null);
  const save = async (e: FormEvent) => {
    e.preventDefault();
    const money = parseAmount(amount, cur);
    if (!name.trim()) return setError('무엇인지 적어 주세요.');
    if (!money) return setError('금액을 숫자로 적어 주세요.');
    const err = await store.add({
      kind: 'spend',
      scope: 'trip',
      title: name.trim().slice(0, 40),
      body: spendBody(money),
    });
    setError(err);
    if (err) return;
    clearItem();
    onDone();
  };
  return (
    <form className="prepaid__new" onSubmit={(e) => void save(e)} aria-label="다른 것 넣기">
      <input
        aria-label="무엇"
        placeholder="무엇 (예: 여행자 보험)"
        value={name}
        maxLength={40}
        autoFocus
        onChange={(e) => setItem((i) => ({ ...i, name: e.target.value }))}
      />
      <div className="spend__row">
        <AmountField
          label="금액"
          placeholder="얼마였어요?"
          value={amount}
          onChange={(v) => setItem((i) => ({ ...i, amount: v }))}
          cur={cur}
          onCur={(c) => setItem((i) => ({ ...i, cur: c }))}
        />
        <button type="submit" disabled={!amount.trim() || !name.trim()}>
          저장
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
