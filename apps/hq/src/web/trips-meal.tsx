import { mealFacts, placeStatus, type Place } from '@mingdom/trips';
import { useState, type ReactNode } from 'react';

/**
 * Restaurants under a lunch or dinner as small cards (#401, 사용자 2026-12-10 "정보를 봐야 고르는 데
 * 도움"): the dish, the neighborhood, that day's hours, a price and how far the next stop is, so
 * the choice can be made without opening anything. "자세히" opens the full place card below.
 */
export function MealPicks({
  meal,
  ideas,
  date,
  nextStop,
  onAdd,
  detail,
  open,
  onOpen,
}: {
  meal: string;
  ideas: Place[];
  date: string;
  nextStop?: Place | undefined;
  /** Missing when the meal is before the day's plan starts (breakfast before the train): info only. */
  onAdd?: ((id: string) => void) | undefined;
  /** Full place card shown under the cards (folded); null when it opens elsewhere (Fold open). */
  detail: ((place: Place) => ReactNode) | null;
  open: string | null;
  onOpen: (id: string | null) => void;
}) {
  const opened = ideas.find((p) => p.id === open);
  // Folded to one line so the day reads first (#408); one tap shows the cards with their facts.
  const [shown, setShown] = useState(false);
  return (
    <div className="meal-picks" role="group" aria-label="근처 맛집">
      <button
        type="button"
        className="meal-picks__label"
        aria-expanded={shown}
        onClick={() => setShown(!shown)}
      >
        <span>
          여기서 먹어 볼까요? 근처 {ideas.length}곳{' '}
          <small>{ideas.map((p) => mealFacts(p, date, nextStop).short).join(' · ')}</small>
        </span>
        <span className="meal-picks__chev" aria-hidden>
          ›
        </span>
      </button>
      {shown && (
        <ul className="meal-picks__list">
          {ideas.map((p) => {
            const f = mealFacts(p, date, nextStop);
            const status = placeStatus(p, date);
            return (
              <li key={p.id} className="meal-card">
                {p.photo && (
                  <div className="meal-card__pic">
                    <img
                      src={p.photo.src}
                      width={p.photo.w}
                      height={p.photo.h}
                      alt={`${f.short} ${p.photo.subject ?? ''} 사진`.replace(/  +/g, ' ')}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                    />
                    {p.photo.subject && <span>{p.photo.subject}</span>}
                  </div>
                )}
                <div className="meal-card__top">
                  {f.near && <span className="meal-card__near">{f.near}</span>}
                  {status.kind === 'check' && <span className="meal-card__check">확인 필요</span>}
                </div>
                <strong className="meal-card__name">{f.short}</strong>
                {f.dish && <span className="meal-card__dish">{f.dish}</span>}
                <p className="meal-card__blurb">{p.blurb}</p>
                <dl className="meal-card__facts">
                  <dt>영업</dt>
                  <dd>{f.hours ?? '시간 확인 필요'}</dd>
                  {f.price && (
                    <>
                      <dt>가격</dt>
                      <dd>{f.price}</dd>
                    </>
                  )}
                  {f.next && (
                    <>
                      <dt>다음</dt>
                      <dd>
                        {f.next.name}까지 약 {f.next.minutes}분
                      </dd>
                    </>
                  )}
                </dl>
                <div className="meal-card__actions">
                  <button
                    type="button"
                    className="meal-card__more"
                    aria-expanded={open === p.id}
                    aria-label={`${p.name} 자세히`}
                    onClick={() => onOpen(open === p.id ? null : p.id)}
                  >
                    {open === p.id ? '접기' : '자세히'}
                  </button>
                  {onAdd && (
                    <button
                      type="button"
                      className="meal-card__add"
                      aria-label={`${meal}에 ${p.name} 넣기`}
                      onClick={() => onAdd(p.id)}
                    >
                      + 넣기
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {opened && detail && <div className="meal-picks__detail">{detail(opened)}</div>}
    </div>
  );
}
