import { AnimatePresence, LayoutGroup, m } from 'motion/react';
import { useCallback, useEffect, useState } from 'react';
import { formatLabel, isToday, type Reel } from '../shared/reels.ts';
import { relativeTimeKo } from '../shared/time.ts';
import { BottomSheet, useWide } from './tickets.tsx';
import { ErrorState, ScreenHeader, Skeleton, listVariants, itemVariants, spring } from './ui.tsx';

/* ───────────── Data ───────────── */

function useReels() {
  const [reels, setReels] = useState<Reel[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(false);

  const load = useCallback(() => {
    const ctrl = new AbortController();
    setLoading(true);
    fetch('/api/reels', { signal: ctrl.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error(String(res.status));
        const body = (await res.json()) as { reels: Reel[] };
        setReels(Array.isArray(body.reels) ? body.reels : []);
        setFailed(false);
      })
      .catch((e: unknown) => {
        if ((e as Error).name !== 'AbortError') setFailed(true);
      })
      .finally(() => setLoading(false));
    return () => ctrl.abort();
  }, []);

  useEffect(() => load(), [load]);
  return { reels, failed, loading, reload: load };
}

/* ───────────── Screen ───────────── */

/** Opened from the projects tab (like 여행), not a bottom tab of its own. */
export function ReelsScreen({ onExit }: { onExit: () => void }) {
  const { reels, failed, loading, reload } = useReels();
  return (
    <div className="reels-screen">
      <m.button
        type="button"
        className="pill-button"
        aria-label="프로젝트로 돌아가기"
        whileTap={{ scale: 0.94 }}
        onClick={onExit}
      >
        ← 프로젝트
      </m.button>
      <ScreenHeader eyebrow="오늘의 릴스" title="릴스" loading={loading} onRefresh={reload} />
      {reels ? (
        <ReelsView reels={reels} now={new Date()} />
      ) : failed ? (
        <ErrorState onRetry={reload} reason="릴스를 불러오지 못했어요" />
      ) : (
        <Skeleton />
      )}
    </div>
  );
}

const length = (r: Reel) =>
  `${formatLabel(r.format)}${r.seconds !== null ? ` · ${Math.round(r.seconds)}초` : ''}`;

type View = 'today' | 'all';

/** List + player. Unfolded: list left of the fold, player right. Cover: tap opens a sheet. */
export function ReelsView({ reels, now }: { reels: Reel[]; now: Date }) {
  const wide = useWide();
  const today = reels.filter((r) => isToday(r.createdAt, now));
  const [picked, setPicked] = useState<View | null>(null);
  // Starts on today, or on everything when nothing was made today.
  const view: View = picked ?? (today.length > 0 ? 'today' : 'all');
  const shown = view === 'today' ? today : reels;
  const [openTag, setOpenTag] = useState<string | null>(null);
  const selected = shown.find((r) => r.tag === openTag) ?? (wide ? shown[0] : undefined);
  const sheetReel = !wide ? reels.find((r) => r.tag === openTag) : undefined;
  const close = useCallback(() => setOpenTag(null), []);

  if (reels.length === 0)
    return (
      <p className="reels__none">
        <span aria-hidden>🎬</span>
        아직 만든 릴스가 없어요.
        <br />
        하루 3개씩 자동으로 만들어서 여기에 올려 드려요.
      </p>
    );

  return (
    <div className="reels">
      <div className="reels__main">
        <LayoutGroup id="reels-view">
          <div className="segments" role="radiogroup" aria-label="보기">
            {(
              [
                ['today', '오늘', today.length],
                ['all', '보관함', reels.length],
              ] as const
            ).map(([key, label, count]) => (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={view === key}
                className={`segments__item ${view === key ? 'is-active' : ''}`}
                onClick={() => setPicked(key)}
              >
                {view === key && (
                  <m.span layoutId="reels-pill" className="segments__pill" transition={spring} />
                )}
                <span className="segments__text">
                  {label} <span className="segments__count">{count}</span>
                </span>
              </button>
            ))}
          </div>
        </LayoutGroup>

        {shown.length > 0 ? (
          <m.ul
            key={view}
            className="reel-list"
            variants={listVariants}
            initial="hidden"
            animate="show"
          >
            {shown.map((r) => (
              <m.li key={r.tag} variants={itemVariants}>
                <m.button
                  type="button"
                  className={`reel-card ${wide && selected?.tag === r.tag ? 'is-selected' : ''}`}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => setOpenTag(r.tag)}
                  aria-label={r.title}
                >
                  <span className="reel-card__thumb">
                    {r.thumb && <img src={r.thumb} alt="" loading="lazy" />}
                  </span>
                  <span className="reel-card__meta">
                    <span className="reel-card__chips">
                      {isToday(r.createdAt, now) && <span className="reel-chip is-new">오늘</span>}
                      <span className="reel-chip">{length(r)}</span>
                    </span>
                    <span className="reel-card__title">{r.title}</span>
                    <span className="reel-card__when">{relativeTimeKo(r.createdAt, now)}</span>
                  </span>
                </m.button>
              </m.li>
            ))}
          </m.ul>
        ) : (
          <p className="reels__none">
            <span aria-hidden>🌙</span>
            오늘은 아직 없어요. 보관함에서 지난 릴스를 볼 수 있어요.
          </p>
        )}
      </div>

      {wide && (
        <section className="reels__side" aria-label="릴스 보기">
          <AnimatePresence mode="wait" initial={false}>
            {selected && (
              <m.div
                key={selected.tag}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, transition: { duration: 0.12 } }}
                transition={spring}
              >
                <ReelPlayer reel={selected} />
              </m.div>
            )}
          </AnimatePresence>
        </section>
      )}

      {!wide && (
        <BottomSheet open={sheetReel !== undefined} onClose={close}>
          {(titleId) => sheetReel && <ReelPlayer reel={sheetReel} titleId={titleId} />}
        </BottomSheet>
      )}
    </div>
  );
}

function ReelPlayer({ reel, titleId }: { reel: Reel; titleId?: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(reel.caption);
      setCopied(true);
      navigator.vibrate?.(8);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };
  return (
    <div className="reel-player">
      <h2 id={titleId} className="reel-player__title">
        {reel.title}
      </h2>
      <video
        className="reel-player__video"
        src={reel.video}
        poster={reel.thumb ?? undefined}
        controls
        playsInline
        preload="metadata"
      />
      <div className="reel-player__actions">
        <a className="reel-action is-main" href={reel.video} download>
          ⬇ 저장 <small>{reel.sizeMb}MB</small>
        </a>
        <button type="button" className="reel-action" onClick={() => void copy()}>
          {copied ? '복사했어요 ✓' : '캡션 복사'}
        </button>
      </div>
      {reel.credits.length > 0 && (
        <p className="reel-player__credits">{reel.credits.join(' · ')}</p>
      )}
    </div>
  );
}
