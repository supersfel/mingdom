import { m } from 'motion/react';
import { formatLabel, shortsUrl, viewsLabel, type Reel } from '../shared/reels.ts';
import { JOURNAL_URL, type ChannelOps, type OpsVideo } from '../shared/reels-ops.ts';
import {
  engagement,
  hourLabel,
  todayPlan,
  type ReelAlert,
  type SlotState,
} from '../shared/reels-report.ts';
import { ChannelOpsCard } from './reels.tsx';
import { useWide } from './tickets.tsx';
import { itemVariants, listVariants } from './ui.tsx';

/**
 * The reels project at a glance (#321): when videos go up and the next one comes, what is stuck,
 * how far monetization is, how each video does, and what was decided.
 */

const SLOT_TEXT: Record<SlotState, string> = {
  done: '올렸어요',
  making: '만드는 중',
  missed: '안 만들었어요',
  next: '다음 영상',
  later: '예정',
  rest: '쉬어요',
};

const pct = (x: number) => `${Math.round(x)}%`;

export function ReelsReport({
  reels,
  ops,
  alerts,
  now,
}: {
  reels: Reel[];
  ops: ChannelOps | null;
  alerts: ReelAlert[];
  now: Date;
}) {
  const wide = useWide();
  const plan = todayPlan(reels, ops?.perDay ?? 1, now);
  const thumbs = new Map(reels.map((r) => [r.tag, r.thumb]));
  const videos = ops?.videos ?? [];
  const eng = engagement(videos);
  const next = (
    <m.section className="rr-card rr-next" variants={itemVariants} aria-label="오늘 올리는 영상">
      <span className="rr-label">다음 영상</span>
      <strong className="rr-next__when">{plan.next.label}</strong>
      <span className="rr-next__count">
        오늘 {plan.made}/{plan.target}개 올렸어요
      </span>
      <ol className="rr-slots">
        {plan.slots.map((s) => (
          <li key={s.hour} className={`rr-slot is-${s.state}`}>
            <span className="rr-slot__dot" aria-hidden />
            <span className="rr-slot__hour">{hourLabel(s.hour)}</span>
            <span className="rr-slot__what">{s.title ?? SLOT_TEXT[s.state]}</span>
          </li>
        ))}
      </ol>
      <p className="rr-note">
        자동 실행은 매일 오전 8시·낮 12시·오후 7시에 돌고, 이번 전략은 하루 {plan.target}
        개예요. 실행이 15분쯤 늦을 수 있어요.
      </p>
    </m.section>
  );
  const stuck = alerts.length > 0 && (
    <m.section className="rr-card rr-alerts" variants={itemVariants} aria-label="막힌 것">
      <h3 className="rr-title">확인이 필요해요 · {alerts.length}</h3>
      <ul>
        {alerts.map((a) => (
          <li key={a.text}>
            <a href={a.url} target="_blank" rel="noreferrer" className="rr-alert">
              <span aria-hidden>{a.kind === 'blocked' ? '⛔' : '🙋'}</span>
              <span>{a.text}</span>
            </a>
          </li>
        ))}
      </ul>
    </m.section>
  );
  const reactions = (
    <m.section className="rr-card" variants={itemVariants} aria-label="반응">
      <h3 className="rr-title">반응</h3>
      <div className="rr-nums">
        <div>
          <span className="rr-label">총 조회</span>
          <strong className="rr-big">{viewsLabel(eng.views)}</strong>
        </div>
        <div>
          <span className="rr-label">좋아요</span>
          <strong className="rr-big">{eng.likes.toLocaleString('ko-KR')}</strong>
        </div>
        <div>
          <span className="rr-label">댓글</span>
          <strong className="rr-big">{eng.comments.toLocaleString('ko-KR')}</strong>
        </div>
      </div>
      {eng.commentsPer1k !== null && (
        <p className="rr-note">
          조회 1,000회당 댓글 {eng.commentsPer1k}개
          {eng.commentsPer1k < 2
            ? ' · 참여가 적어요. 투표 질문을 더 갈리게 써 봐요.'
            : ' · 괜찮아요.'}
        </p>
      )}
    </m.section>
  );
  const channel = ops && (
    <m.div variants={itemVariants}>
      <ChannelOpsCard ops={ops} />
    </m.div>
  );
  const perVideo = (
    <m.section className="rr-card" variants={itemVariants} aria-label="영상별 성과">
      <h3 className="rr-title">영상별 성과</h3>
      {videos.length === 0 ? (
        <p className="rr-note">유튜브에 올린 영상이 생기면 여기에 조회·댓글이 쌓여요.</p>
      ) : (
        <ul className="rr-videos">
          {videos.map((v, i) => (
            <VideoRow key={v.id} v={v} thumb={thumbs.get(v.tag) ?? null} top={i === 0} />
          ))}
        </ul>
      )}
      <p className="rr-note">
        조회·좋아요·댓글은 유튜브 실시간 수치, 시청 지속률은 2~3일 늦게 들어와요.
      </p>
    </m.section>
  );
  const decisions = ops && ops.log.length > 0 && (
    <m.section className="rr-card" variants={itemVariants} aria-label="운영 결정">
      <h3 className="rr-title">운영 결정</h3>
      <ol className="rr-log">
        {ops.log.map((d, i) => (
          <li key={`${d.date}-${i}`}>
            <span className="rr-label">{d.date.slice(5).replace('-', '/')}</span>
            <strong>{d.decision}</strong>
            <span className="rr-why">{d.why}</span>
          </li>
        ))}
      </ol>
      <a className="ops__link" href={JOURNAL_URL} target="_blank" rel="noreferrer">
        운영 일지 전체 ›
      </a>
    </m.section>
  );
  const places = (
    <m.section className="rr-card" variants={itemVariants} aria-label="연결된 곳">
      <h3 className="rr-title">올리는 곳</h3>
      <ul className="rr-links">
        <li>
          <span>유튜브 쇼츠</span>
          <span className="reel-chip is-new">자동 업로드</span>
        </li>
        <li>
          <span>인스타 릴스</span>
          <span className="reel-chip">손으로 공유</span>
        </li>
        <li>
          <span>틱톡</span>
          <span className="reel-chip">손으로 공유</span>
        </li>
      </ul>
    </m.section>
  );

  // Unfolded: each column stacks on its own. As one grid, the long video list was spread over the
  // left rows and pushed 운영 결정 a screen and a half down (#761).
  return (
    <m.div className="rr" variants={listVariants} initial="hidden" animate="show">
      {wide ? (
        <>
          <div className="rr__col">
            {next}
            {stuck}
            {channel}
            {decisions}
            {places}
          </div>
          <div className="rr__col">
            {reactions}
            {perVideo}
          </div>
        </>
      ) : (
        <>
          {next}
          {stuck}
          {reactions}
          {channel}
          {perVideo}
          {decisions}
          {places}
        </>
      )}
    </m.div>
  );
}

function VideoRow({ v, thumb, top }: { v: OpsVideo; thumb: string | null; top: boolean }) {
  return (
    <li>
      <a
        className={`rr-video ${top ? 'is-top' : ''}`}
        href={shortsUrl(v.id)}
        target="_blank"
        rel="noreferrer"
        aria-label={`${v.title} 유튜브에서 보기, 조회 ${v.views}회`}
      >
        <span className="rr-video__thumb">
          {thumb && <img src={thumb} alt="" loading="lazy" />}
        </span>
        <span className="rr-video__meta">
          <span className="rr-video__title">{v.title}</span>
          <span className="rr-video__chips">
            <span className="reel-chip">{formatLabel(v.format)}</span>
            {top && v.views > 0 && <span className="reel-chip is-views">가장 많이 봤어요</span>}
            <span className="rr-video__date">{v.publishedAt.slice(5).replace('-', '/')}</span>
          </span>
        </span>
        <span className="rr-video__nums">
          <strong>{viewsLabel(v.views)}</strong>
          <span>
            ♥ {v.likes} · 💬 {v.comments}
            {v.avgViewPct > 0 && ` · 지속 ${pct(v.avgViewPct)}`}
          </span>
        </span>
      </a>
    </li>
  );
}
