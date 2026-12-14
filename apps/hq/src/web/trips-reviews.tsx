import type { Place } from '@mingdom/trips';

/**
 * What people who went say (#162): good points and things to watch, paraphrased from the cited
 * review pages, with the date they were read. Nothing for a place without a summary yet.
 */
export function PlaceReviews({ place }: { place: Place }) {
  const r = place.reviews;
  if (!r) return null;
  return (
    <section className="pd__reviews" aria-label="다녀온 사람들 후기 요약">
      <h4 className="pd__reviews-title">다녀온 사람들 후기</h4>
      <p className="pd__reviews-label">좋았다는 말</p>
      <ul>
        {r.good.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      {r.watch && r.watch.length > 0 && (
        <>
          <p className="pd__reviews-label is-warn">아쉽다는 말</p>
          <ul>
            {r.watch.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </>
      )}
      <p className="pd__reviews-src">
        {r.sources.map((s) => (
          <a key={s.url} className="place__cite" href={s.url} target="_blank" rel="noreferrer">
            {s.label}
          </a>
        ))}
        <span className="place__checked">{r.checked} 읽음</span>
      </p>
    </section>
  );
}
