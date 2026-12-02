import { AnimatePresence, LayoutGroup, m } from 'motion/react';
import { useMemo, useState } from 'react';
import { displayLabels } from '../shared/labels.ts';
import { relativeTimeKo } from '../shared/time.ts';
import type { Issue, IssueStatus, Overview, PullRequest } from '../shared/types.ts';
import {
  Card,
  CountUp,
  Empty,
  LinkRow,
  ScreenHeader,
  itemVariants,
  listVariants,
  spring,
} from './ui.tsx';

export interface ScreenProps {
  data: Overview;
  loading: boolean;
  refresh: () => void;
  navigate: (tab: string, options?: { taskFilter?: IssueStatus }) => void;
  taskFilter?: IssueStatus | undefined;
}

/* ───────────── Home ───────────── */

function headline({ stats }: Overview): string {
  if (stats.blocked > 0) return `막힌 작업이 ${stats.blocked}개 있어요`;
  if (stats.inProgress > 0) return `지금 ${stats.inProgress}개 작업이\n진행 중이에요`;
  if (stats.todo > 0) return `할 일 ${stats.todo}개가\n기다리고 있어요`;
  return '모든 일을 끝냈어요\n새 작업을 맡겨주세요';
}

type Activity =
  { kind: 'issue'; at: string; item: Issue } | { kind: 'pr'; at: string; item: PullRequest };

export function HomeScreen({ data, loading, refresh, navigate }: ScreenProps) {
  const { stats } = data;
  const activity = useMemo<Activity[]>(
    () =>
      [
        ...data.issues.map((item) => ({ kind: 'issue' as const, at: item.updatedAt, item })),
        ...data.pullRequests.map((item) => ({ kind: 'pr' as const, at: item.updatedAt, item })),
      ]
        .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
        .slice(0, 6),
    [data],
  );
  const remaining = stats.inProgress + stats.todo;
  const weekTotal = stats.doneThisWeek + remaining;
  const progress = weekTotal === 0 ? 0 : stats.doneThisWeek / weekTotal;
  const percent = Math.round(progress * 100);

  return (
    <>
      <ScreenHeader
        eyebrow="mingdom"
        title={headline(data)}
        fetchedAt={data.fetchedAt}
        loading={loading}
        onRefresh={refresh}
      />
      <m.div className="stack" variants={listVariants} initial="hidden" animate="show">
        <div className="overview">
          <Card
            className="hero"
            label={`이번 주 진행률 ${percent}%`}
            onClick={() => navigate('tasks', { taskFilter: 'done' })}
          >
            <p className="hero__label">이번 주 진행률</p>
            <p className="hero__value">
              <CountUp value={percent} />
              <span className="unit">%</span>
            </p>
            <div className="progress" aria-hidden>
              <m.div
                className="progress__bar"
                initial={{ scaleX: 0 }}
                animate={{ scaleX: progress }}
                transition={{ ...spring, delay: 0.15 }}
              />
            </div>
            <p className="hero__caption">
              {stats.doneThisWeek}개 완료 · 남은 일 {remaining}개
            </p>
          </Card>

          <div className="grid">
            <Stat
              label="진행 중"
              value={stats.inProgress}
              tone="blue"
              onClick={() => navigate('tasks', { taskFilter: 'in_progress' })}
            />
            <Stat
              label="할 일"
              value={stats.todo}
              tone="neutral"
              onClick={() => navigate('tasks', { taskFilter: 'todo' })}
            />
            <Stat
              label="열린 PR"
              value={stats.openPullRequests}
              tone="green"
              onClick={() => navigate('pulls')}
            />
            <Stat
              label="이번 주 머지"
              value={stats.mergedThisWeek}
              tone="purple"
              onClick={() => navigate('pulls')}
            />
          </div>
        </div>

        <m.section variants={itemVariants} className="section">
          <h2>최근 활동</h2>
          {activity.length === 0 ? (
            <Empty emoji="🌱" title="아직 활동이 없어요" />
          ) : (
            <div className="list">
              {activity.map((a) =>
                a.kind === 'issue' ? (
                  <LinkRow key={`i${a.item.number}`} href={a.item.url}>
                    <StatusDot status={a.item.status} />
                    <RowText
                      title={a.item.title}
                      meta={`이슈 #${a.item.number} · ${relativeTimeKo(a.at)}`}
                      blocked={a.item.blocked && a.item.status !== 'done'}
                    />
                  </LinkRow>
                ) : (
                  <LinkRow key={`p${a.item.number}`} href={a.item.url}>
                    <PrIcon state={a.item.state} />
                    <RowText
                      title={a.item.title}
                      meta={`PR #${a.item.number} · ${relativeTimeKo(a.at)}`}
                    />
                  </LinkRow>
                ),
              )}
            </div>
          )}
        </m.section>
      </m.div>
    </>
  );
}

function Stat({
  label,
  value,
  tone,
  onClick,
}: {
  label: string;
  value: number;
  tone: 'neutral' | 'green' | 'blue' | 'purple';
  onClick: () => void;
}) {
  return (
    <Card className={`stat stat--${tone}`} label={`${label} ${value}개`} onClick={onClick}>
      <p className="stat__label">{label}</p>
      <p className="stat__value">
        <CountUp value={value} />
      </p>
    </Card>
  );
}

/* ───────────── Tasks ───────────── */

const FILTERS: { id: IssueStatus; label: string }[] = [
  { id: 'in_progress', label: '진행 중' },
  { id: 'todo', label: '할 일' },
  { id: 'done', label: '완료' },
];

export function TasksScreen({ data, loading, refresh, taskFilter }: ScreenProps) {
  const counts = useMemo(() => {
    const c: Record<IssueStatus, number> = { todo: 0, in_progress: 0, done: 0 };
    for (const issue of data.issues) c[issue.status]++;
    return c;
  }, [data.issues]);

  const [filter, setFilter] = useState<IssueStatus>(
    taskFilter ?? (counts.in_progress > 0 ? 'in_progress' : 'todo'),
  );
  const visible = data.issues.filter((issue) => issue.status === filter);

  return (
    <>
      <ScreenHeader
        title="할 일"
        fetchedAt={data.fetchedAt}
        loading={loading}
        onRefresh={refresh}
      />
      <LayoutGroup id="task-filter">
        <div className="segmented" role="radiogroup" aria-label="상태">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              role="radio"
              aria-checked={filter === f.id}
              className={`segmented__item ${filter === f.id ? 'is-active' : ''}`}
              onClick={() => setFilter(f.id)}
            >
              {filter === f.id && (
                <m.span layoutId="segment-pill" className="segmented__pill" transition={spring} />
              )}
              <span className="segmented__text">
                {f.label} <span className="segmented__count">{counts[f.id]}</span>
              </span>
            </button>
          ))}
        </div>
      </LayoutGroup>

      <AnimatePresence mode="popLayout" initial={false}>
        {visible.length === 0 ? (
          <Empty
            key={`empty-${filter}`}
            emoji={filter === 'done' ? '🏁' : '☕️'}
            title={
              filter === 'in_progress'
                ? '진행 중인 작업이 없어요'
                : filter === 'todo'
                  ? '할 일이 없어요'
                  : '아직 완료한 작업이 없어요'
            }
          />
        ) : (
          <m.div
            key={filter}
            className="list"
            variants={listVariants}
            initial="hidden"
            animate="show"
            exit={{ opacity: 0 }}
          >
            {visible.map((issue) => (
              <LinkRow key={issue.number} href={issue.url}>
                <StatusDot status={issue.status} />
                <RowText
                  title={issue.title}
                  meta={`#${issue.number} · ${relativeTimeKo(issue.closedAt ?? issue.updatedAt)}`}
                  labels={issue.labels.map((l) => l.name)}
                  blocked={issue.blocked}
                />
              </LinkRow>
            ))}
          </m.div>
        )}
      </AnimatePresence>
    </>
  );
}

/* ───────────── Pull requests ───────────── */

const PR_STATE_LABEL = { open: '리뷰 중', merged: '머지됨', closed: '닫힘' } as const;

export function PullsScreen({ data, loading, refresh }: ScreenProps) {
  return (
    <>
      <ScreenHeader title="PR" fetchedAt={data.fetchedAt} loading={loading} onRefresh={refresh} />
      {data.pullRequests.length === 0 ? (
        <Empty emoji="📭" title="아직 PR이 없어요" />
      ) : (
        <m.div className="list" variants={listVariants} initial="hidden" animate="show">
          {data.pullRequests.map((pr) => (
            <LinkRow key={pr.number} href={pr.url}>
              <PrIcon state={pr.state} />
              <div className="row__text">
                <p className="row__title">{pr.title}</p>
                <p className="row__meta">
                  <span className={`badge badge--${pr.state}`}>{PR_STATE_LABEL[pr.state]}</span>#
                  {pr.number} · {relativeTimeKo(pr.mergedAt ?? pr.updatedAt)}
                  <span className="diff">
                    <span className="diff__add">+{pr.additions}</span>
                    <span className="diff__del">−{pr.deletions}</span>
                  </span>
                </p>
              </div>
            </LinkRow>
          ))}
        </m.div>
      )}
    </>
  );
}

/* ───────────── Projects ───────────── */

export function ProjectsScreen({ data, loading, refresh }: ScreenProps) {
  return (
    <>
      <ScreenHeader
        title="프로젝트"
        fetchedAt={data.fetchedAt}
        loading={loading}
        onRefresh={refresh}
      />
      {data.projects.length === 0 ? (
        <Empty
          emoji="🧱"
          title="아직 프로젝트 카드가 없어요"
          body="apps/<이름>/PROJECT.md 를 추가하면 여기에 보여요."
        />
      ) : (
        <m.div
          className="stack stack--cards"
          variants={listVariants}
          initial="hidden"
          animate="show"
        >
          {data.projects.map((p) => (
            <Card key={p.slug} className="project">
              <div className="project__head">
                <span className="project__avatar" aria-hidden>
                  {p.name.slice(0, 1)}
                </span>
                <div>
                  <p className="project__name">{p.name}</p>
                  <p className="project__slug">apps/{p.slug}</p>
                </div>
                <span className="chip">{p.status}</span>
              </div>
              {p.summary && <p className="project__summary">{p.summary}</p>}
              {p.url && (
                <a className="project__link" href={p.url} target="_blank" rel="noopener noreferrer">
                  열어보기 →
                </a>
              )}
            </Card>
          ))}
        </m.div>
      )}
    </>
  );
}

/* ───────────── Bits ───────────── */

function RowText({
  title,
  meta,
  labels = [],
  blocked = false,
}: {
  title: string;
  meta: string;
  labels?: string[];
  blocked?: boolean;
}) {
  const shown = displayLabels(labels);
  return (
    <div className="row__text">
      <p className="row__title">{title}</p>
      <p className="row__meta">
        {blocked && <span className="badge badge--blocked">막힘</span>}
        {meta}
        {shown.map((l) => (
          <span key={l} className="tag">
            {l}
          </span>
        ))}
      </p>
    </div>
  );
}

function StatusDot({ status }: { status: IssueStatus }) {
  return <span className={`dot dot--${status}`} aria-hidden />;
}

function PrIcon({ state }: { state: PullRequest['state'] }) {
  return (
    <span className={`pr-icon pr-icon--${state}`} aria-hidden>
      <svg viewBox="0 0 24 24" width="16" height="16">
        <circle cx="6" cy="6" r="2.5" fill="none" stroke="currentColor" strokeWidth="2" />
        <circle cx="6" cy="18" r="2.5" fill="none" stroke="currentColor" strokeWidth="2" />
        <circle cx="18" cy="18" r="2.5" fill="none" stroke="currentColor" strokeWidth="2" />
        <path
          d="M6 8.5v7M18 15.5V10a3 3 0 0 0-3-3h-4"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}
