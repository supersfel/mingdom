import { AnimatePresence, LayoutGroup, m } from 'motion/react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  formatLabel,
  isToday,
  PLATFORM_NAMES,
  PLATFORMS,
  postText,
  shortsUrl,
  totalViews,
  viewsLabel,
  REQUEST_FORMATS,
  type Platform,
  TOPIC_MAX,
  type Reel,
  type ReelRequest,
  type ReelRequestInput,
  type RequestFormat,
  withSent,
} from '../shared/reels.ts';
import { etaLabel, JOURNAL_URL, type ChannelOps } from '../shared/reels-ops.ts';
import type { ReelAlert } from '../shared/reels-report.ts';
import { relativeTimeKo } from '../shared/time.ts';
import { ReelsReport } from './reels-report.tsx';
import { notePosted, usePosted } from './posted.ts';
import { browserShareDeps, shareVideo, type ShareResult } from './share.ts';
import { BottomSheet, useWide } from './tickets.tsx';
import { hasDraft, useDraft, useSending, type SendState } from './trips-draft.ts';
import { ErrorState, ScreenHeader, Skeleton, listVariants, itemVariants, spring } from './ui.tsx';

/* ───────────── Data ───────────── */

function useReels() {
  const [reels, setReels] = useState<Reel[] | null>(null);
  const [requests, setRequests] = useState<ReelRequest[]>([]);
  const [ops, setOps] = useState<ChannelOps | null>(null);
  const [alerts, setAlerts] = useState<ReelAlert[]>([]);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(false);

  const load = useCallback(() => {
    const ctrl = new AbortController();
    setLoading(true);
    fetch('/api/reels', { signal: ctrl.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error(String(res.status));
        const body = (await res.json()) as {
          reels: Reel[];
          requests?: ReelRequest[];
          ops?: ChannelOps | null;
          alerts?: ReelAlert[];
        };
        setReels(Array.isArray(body.reels) ? body.reels : []);
        setRequests(Array.isArray(body.requests) ? body.requests : []);
        setOps(body.ops ?? null);
        setAlerts(Array.isArray(body.alerts) ? body.alerts : []);
        setFailed(false);
      })
      .catch((e: unknown) => {
        if ((e as Error).name !== 'AbortError') setFailed(true);
      })
      .finally(() => setLoading(false));
    return () => ctrl.abort();
  }, []);

  useEffect(() => load(), [load]);
  return { reels, requests, ops, alerts, failed, loading, reload: load };
}

/** Files a request (an issue the PC picks up). Throws so the sheet can say it failed. */
async function sendRequest(input: ReelRequestInput): Promise<number> {
  const res = await fetch('/api/reels/requests', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!res.ok) throw new Error(String(res.status));
  const { number } = (await res.json()) as { number: number };
  return number;
}

/* ───────────── Channel ───────────── */

const pctOf = (x: number) => Math.round(x * 100);

function Bar({ label, value }: { label: string; value: number }) {
  const pct = pctOf(value);
  return (
    <div
      className="ops-bar"
      role="progressbar"
      aria-label={`${label} ${pct}%`}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
    >
      {pct > 0 && <span className="ops-bar__fill" style={{ width: `${pct}%` }} />}
    </div>
  );
}

/** Where the channel stands: subscribers, monetization progress, this week's plan (#423). */
export function ChannelOpsCard({ ops, folded = false }: { ops: ChannelOps; folded?: boolean }) {
  const [open, setOpen] = useState(!folded);
  const ad = ops.gates.find((g) => g.label === '광고 수익') ?? ops.gates.at(-1);
  const mix = ops.formats.map((f) => `${formatLabel(f.format)} ${pctOf(f.share)}%`).join(' · ');
  return (
    <section className="ops" aria-label="채널 현황">
      <div className="ops__stats">
        <div>
          <span className="ops__label">구독자</span>
          <strong className="ops__big">{ops.subs.toLocaleString('ko-KR')}</strong>
        </div>
        <div>
          <span className="ops__label">90일 조회</span>
          <strong className="ops__big">{viewsLabel(ops.views90)}</strong>
        </div>
        <div>
          <span className="ops__label">하루 평균</span>
          <span className="ops__mid">
            +{ops.subsPerDay.toFixed(1)}명 · {viewsLabel(Math.round(ops.viewsPerDay))}회
          </span>
        </div>
      </div>
      {!open && (
        <button
          type="button"
          className="ops__more"
          aria-expanded={false}
          onClick={() => setOpen(true)}
        >
          <span>
            {ad ? `${ad.label}까지 ${etaLabel(ad)}` : '수익화 진행률'} · 하루 {ops.perDay}개
          </span>
          <span aria-hidden>자세히 ›</span>
        </button>
      )}
      {open && (
        <>
          <ul className="ops__gates">
            {ops.gates.map((g) => (
              <li key={g.label} className="ops__gate">
                <div className="ops__gate-head">
                  <span>{g.label}</span>
                  <span className={g.met ? 'ops__eta is-met' : 'ops__eta'}>{etaLabel(g)}</span>
                </div>
                <div className="ops__bars">
                  <span className="ops__bar-label">구독</span>
                  <Bar label={`${g.label} 구독`} value={g.subs} />
                  <span className="ops__bar-label">쇼츠 조회</span>
                  <Bar label={`${g.label} 쇼츠 조회`} value={g.views} />
                </div>
              </li>
            ))}
          </ul>
          <p className="ops__plan">
            <span className="ops__label">이번 전략</span> 하루 {ops.perDay}개 · {mix}
          </p>
          {ops.findings.length > 0 && (
            <ul className="ops__findings">
              {ops.findings.slice(0, 3).map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
          )}
          {ops.last && (
            <p className="ops__decision">
              <span className="ops__label">{ops.last.date.slice(5).replace('-', '/')} 결정</span>{' '}
              {ops.last.decision}
            </p>
          )}
          <a className="ops__link" href={JOURNAL_URL} target="_blank" rel="noreferrer">
            운영 일지 ›
          </a>
        </>
      )}
    </section>
  );
}

/* ───────────── Screen ───────────── */

/** Opened from the projects tab (like 여행), not a bottom tab of its own. */
export function ReelsScreen({ onExit }: { onExit: () => void }) {
  const { reels, requests, ops, alerts, failed, loading, reload } = useReels();
  const [sent, setSent] = useState<ReelRequest[]>([]);
  const onRequest = useCallback(
    async (input: ReelRequestInput) => {
      const number = await sendRequest(input);
      const at = new Date().toISOString();
      setSent((s) => [...s, { number, ...input, createdAt: at, making: false }]);
      reload();
    },
    [reload],
  );
  const shownRequests = withSent(requests, sent, new Date());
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
      <ScreenHeader eyebrow="릴스·쇼츠 채널" title="릴스" loading={loading} onRefresh={reload} />
      {reels ? (
        <ReelsProject
          reels={reels}
          requests={shownRequests}
          onRequest={onRequest}
          now={new Date()}
          ops={ops}
          alerts={alerts}
        />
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
type Tab = 'report' | 'videos' | 'requests';
const TABS: [Tab, string][] = [
  ['report', '현황'],
  ['videos', '영상'],
  ['requests', '요청'],
];

/** The reels project: report first (#321), then the videos, then requests. */
export function ReelsProject({
  reels,
  requests,
  onRequest,
  now,
  ops,
  alerts,
}: {
  reels: Reel[];
  requests: ReelRequest[];
  onRequest: (input: ReelRequestInput) => Promise<void>;
  now: Date;
  ops: ChannelOps | null;
  alerts: ReelAlert[];
}) {
  const [tab, setTab] = useState<Tab>('report');
  return (
    <>
      <LayoutGroup id="reels-tabs">
        <div className="segments" role="tablist" aria-label="릴스 보기">
          {TABS.map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              className={`segments__item ${tab === key ? 'is-active' : ''}`}
              onClick={() => setTab(key)}
            >
              {tab === key && (
                <m.span layoutId="reels-tab-pill" className="segments__pill" transition={spring} />
              )}
              <span className="segments__text">
                {label}
                {key === 'requests' && requests.length > 0 && (
                  <span className="segments__count"> {requests.length}</span>
                )}
              </span>
            </button>
          ))}
        </div>
      </LayoutGroup>
      {tab === 'report' && <ReelsReport reels={reels} ops={ops} alerts={alerts} now={now} />}
      {tab === 'videos' && (
        <ReelsView reels={reels} requests={[]} onRequest={onRequest} now={now} listOnly />
      )}
      {tab === 'requests' && (
        <div className="reels">
          <div className="reels__main">
            <RequestsPanel requests={requests} onRequest={onRequest} />
          </div>
        </div>
      )}
    </>
  );
}

/** "새로 만들어 줘" and its sheet. What is typed there stays until it is sent (#746). */
function AskReel({ onRequest }: { onRequest: (input: ReelRequestInput) => Promise<void> }) {
  const [asking, setAsking] = useState(false);
  const stopAsking = useCallback(() => setAsking(false), []);
  const { state, run } = useSending(onRequest);
  return (
    <>
      <m.button
        type="button"
        className="reel-ask"
        whileTap={{ scale: 0.97 }}
        onClick={() => setAsking(true)}
      >
        {state === 'failed' ? (
          '요청을 못 보냈어요 · 다시 보내기'
        ) : !asking && state === 'idle' && hasDraft(REQUEST_DRAFT) ? (
          '적던 요청 이어 쓰기'
        ) : (
          <>
            <span aria-hidden>✨</span> 새로 만들어 줘
          </>
        )}
      </m.button>
      <BottomSheet open={asking} onClose={stopAsking}>
        {(titleId) => (
          <RequestForm titleId={titleId} state={state} onRequest={run} onDone={stopAsking} />
        )}
      </BottomSheet>
    </>
  );
}

/** The ask button and the waiting requests. */
function RequestsPanel({
  requests,
  onRequest,
}: {
  requests: ReelRequest[];
  onRequest: (input: ReelRequestInput) => Promise<void>;
}) {
  return (
    <>
      <AskReel onRequest={onRequest} />
      {requests.length > 0 ? (
        <ul className="reel-requests" aria-label="요청한 릴스">
          {requests.map((q) => (
            <li key={q.number} className="reel-request">
              <span className="reel-request__topic">{q.topic || '오늘 화제에서 골라요'}</span>
              <span className="reel-request__meta">
                {q.format !== 'auto' && <span className="reel-chip">{formatLabel(q.format)}</span>}
                <span className={`reel-chip ${q.making ? 'is-new' : ''}`}>
                  {q.making ? '만드는 중' : '대기 중'}
                </span>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="reels__none">
          <span aria-hidden>💡</span>
          만들고 싶은 주제가 있으면 요청해 주세요.
          <br />
          다음 자동 실행 때 먼저 만들어요.
        </p>
      )}
    </>
  );
}

/** List + player. Unfolded: list left of the fold, player right. Cover: tap opens a sheet. */
export function ReelsView({
  reels,
  requests,
  onRequest,
  now,
  ops = null,
  listOnly = false,
}: {
  reels: Reel[];
  requests: ReelRequest[];
  onRequest: (input: ReelRequestInput) => Promise<void>;
  now: Date;
  /** The channel's running numbers (#423); hidden until the first daily report. */
  ops?: ChannelOps | null;
  /** Inside the project tabs: the report and requests live in their own tabs. */
  listOnly?: boolean;
}) {
  const wide = useWide();
  const ask = listOnly ? null : (
    <>
      {ops && <ChannelOpsCard ops={ops} folded={!wide} />}
      <AskReel onRequest={onRequest} />
      {requests.length > 0 && (
        <ul className="reel-requests" aria-label="요청한 릴스">
          {requests.map((q) => (
            <li key={q.number} className="reel-request">
              <span className="reel-request__topic">{q.topic || '오늘 화제에서 골라요'}</span>
              <span className="reel-request__meta">
                {q.format !== 'auto' && <span className="reel-chip">{formatLabel(q.format)}</span>}
                <span className={`reel-chip ${q.making ? 'is-new' : ''}`}>
                  {q.making ? '만드는 중' : '대기 중'}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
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
      <div className="reels">
        <div className="reels__main">
          {ask}
          <p className="reels__none">
            <span aria-hidden>🎬</span>
            아직 만든 릴스가 없어요.
            <br />
            매일 자동으로 만들어서 여기에 올려 드려요.
          </p>
        </div>
      </div>
    );

  return (
    <div className="reels">
      <div className="reels__main">
        {ask}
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
                      <PostedChips reel={r} />
                      {r.stats && (
                        <span className="reel-chip is-views">조회 {viewsLabel(totalViews(r))}</span>
                      )}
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

const FORMAT_NAMES: Record<RequestFormat, string> = {
  auto: '알아서',
  card: formatLabel('card'),
  story: formatLabel('story'),
  top3: formatLabel('top3'),
};

const REQUEST_DRAFT = 'hq:reel-request';

function RequestForm({
  titleId,
  state,
  onRequest,
  onDone,
}: {
  titleId: string;
  state: SendState;
  /** Resolves to whether it was sent. */
  onRequest: (input: ReelRequestInput) => Promise<boolean>;
  onDone: () => void;
}) {
  const [{ topic, format }, setInput, clearInput] = useDraft<ReelRequestInput>(REQUEST_DRAFT, {
    topic: '',
    format: 'auto',
  });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (state === 'sending') return;
    if (!(await onRequest({ topic: topic.trim(), format }))) return;
    clearInput();
    navigator.vibrate?.(10);
    onDone();
  };

  return (
    <form className="reel-form" onSubmit={(e) => void submit(e)}>
      <h2 id={titleId} className="reel-player__title">
        어떤 릴스를 만들까요?
      </h2>
      <label className="reel-form__field">
        <span className="reel-form__label">주제</span>
        <input
          aria-label="주제"
          value={topic}
          maxLength={TOPIC_MAX}
          placeholder="비워 두면 오늘 화제에서 골라요"
          onChange={(e) => setInput((i) => ({ ...i, topic: e.target.value }))}
        />
      </label>
      <div className="segments reel-form__formats" role="radiogroup" aria-label="형식">
        {REQUEST_FORMATS.map((f) => (
          <button
            key={f}
            type="button"
            role="radio"
            aria-checked={format === f}
            className={`segments__item ${format === f ? 'is-active' : ''}`}
            onClick={() => setInput((i) => ({ ...i, format: f }))}
          >
            {format === f && (
              <m.span layoutId="reel-form-pill" className="segments__pill" transition={spring} />
            )}
            <span className="segments__text">{FORMAT_NAMES[f]}</span>
          </button>
        ))}
      </div>
      <p className="reel-form__hint">
        PC가 8시·12시·19시에 받아서 만들어요. 다 되면 오늘 목록에 올라와요.
      </p>
      {state === 'failed' && (
        <p className="reel-form__error" role="alert">
          요청을 못 보냈어요. 잠시 뒤 다시 눌러 주세요.
        </p>
      )}
      <m.button
        type="submit"
        className="reel-action is-main reel-form__submit"
        whileTap={{ scale: 0.97 }}
        disabled={state === 'sending'}
      >
        {state === 'sending' ? '보내는 중…' : '만들어 줘'}
      </m.button>
    </form>
  );
}

const POST_NOTES: Record<ShareResult | 'idle' | 'busy', string> = {
  idle: '누르면 문구가 복사되고 공유 창이 떠요. 앱을 고르고 붙여넣기만 하면 돼요.',
  busy: '영상 준비 중이에요…',
  shared: '문구는 복사돼 있어요. 앱에서 붙여넣고 올려 주세요.',
  saved: '문구를 복사하고 영상을 저장했어요. 앱에서 영상을 고르고 붙여넣어 주세요.',
  again: '영상이 준비됐어요. 한 번만 더 눌러 주세요.',
  cancelled: '문구는 복사돼 있어요. 다시 누르면 공유 창이 떠요.',
  failed: '영상을 못 받았어요. 잠시 뒤 다시 눌러 주세요.',
};

/** One button per app: copies that app's text and opens the share sheet with the video (#319). */
function PostButtons({ reel }: { reel: Reel }) {
  const [state, setState] = useState<{ on: Platform | null; note: keyof typeof POST_NOTES }>({
    on: null,
    note: 'idle',
  });
  const post = async (platform: Platform) => {
    if (state.note === 'busy') return;
    setState({ on: platform, note: 'busy' });
    navigator.vibrate?.(8);
    const note = await shareVideo(
      { tag: reel.tag, text: postText(reel, platform) },
      browserShareDeps(),
    );
    setState({ on: platform, note });
    if (note === 'shared' || note === 'saved') notePosted(reel.tag, platform);
  };
  const posted = usePosted(reel.tag);
  return (
    <div className="reel-player__actions reel-post">
      <p className="reel-post__label">어디에 올릴까요?</p>
      <div className="reel-post__apps" role="group" aria-label="올리기">
        {PLATFORMS.map((p) =>
          // Already on YouTube by the automatic upload (#605): open it instead of posting twice.
          p === 'youtube' && reel.youtube ? (
            <m.a
              key={p}
              className="reel-action is-done"
              href={shortsUrl(reel.youtube)}
              target="_blank"
              rel="noreferrer noopener"
              whileTap={{ scale: 0.95 }}
            >
              {PLATFORM_NAMES[p]} ✓ <small>보기</small>
            </m.a>
          ) : (
            <m.button
              key={p}
              type="button"
              className={`reel-action ${state.on === p ? 'is-main' : ''}`}
              whileTap={{ scale: 0.95 }}
              disabled={state.note === 'busy'}
              onClick={() => void post(p)}
            >
              {PLATFORM_NAMES[p]}
              {state.on === p && state.note === 'busy' ? '…' : posted.includes(p) ? ' ✓' : ''}
            </m.button>
          ),
        )}
      </div>
      <p className="reel-post__note" role="status">
        {POST_NOTES[state.note]}
      </p>
      <a className="reel-post__save" href={reel.video} download>
        ⬇ 영상만 저장 <small>{reel.sizeMb}MB</small>
      </a>
    </div>
  );
}

/** "유튜브 ✓" chips on a list card for the apps this reel was shared to (#338). */
function PostedChips({ reel }: { reel: Pick<Reel, 'tag' | 'youtube'> }) {
  const tapped = usePosted(reel.tag);
  // The automatic upload counts too (#605), without a tap on this phone.
  const posted = PLATFORMS.filter((p) => tapped.includes(p) || (p === 'youtube' && reel.youtube));
  return (
    <>
      {posted.map((p) => (
        <span key={p} className="reel-chip is-done">
          {PLATFORM_NAMES[p]} ✓
        </span>
      ))}
    </>
  );
}

function ReelPlayer({ reel, titleId }: { reel: Reel; titleId?: string }) {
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
      <PostButtons key={reel.tag} reel={reel} />
      {reel.credits.length > 0 && (
        <p className="reel-player__credits">{reel.credits.join(' · ')}</p>
      )}
    </div>
  );
}
