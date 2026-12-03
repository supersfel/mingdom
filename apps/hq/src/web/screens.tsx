import { AnimatePresence, LayoutGroup, m } from 'motion/react';
import { useMemo, useState } from 'react';
import { launcherApps } from '../shared/apps.ts';
import { displayLabels } from '../shared/labels.ts';
import { relativeTimeKo } from '../shared/time.ts';
import type { Category, Issue, IssueStatus, Overview, PullRequest } from '../shared/types.ts';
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
import { useInstall } from './install.ts';

export interface ScreenProps {
  data: Overview;
  loading: boolean;
  refresh: () => void;
  navigate: (tab: string, options?: { category?: string }) => void;
  taskCategory?: string | undefined;
}

const STATUS_LABEL: Record<IssueStatus, string> = {
  in_progress: '진행 중',
  todo: '할 일',
  done: '완료',
};

/* ───────────── Home ───────────── */

function headline({ stats }: Overview): string {
  if (stats.blocked > 0) return `막힌 작업이 ${stats.blocked}개 있어요`;
  if (stats.inProgress > 0) return `지금 ${stats.inProgress}개 작업을\n하고 있어요`;
  if (stats.todo > 0) return `할 일 ${stats.todo}개가\n기다리고 있어요`;
  return '모든 일을 끝냈어요\n새 작업을 맡겨주세요';
}

type Activity =
  { kind: 'issue'; at: string; item: Issue } | { kind: 'pr'; at: string; item: PullRequest };

export function HomeScreen({ data, loading, refresh, navigate }: ScreenProps) {
  const { stats } = data;
  const names = useCategoryNames(data.categories);
  const doing = useMemo(() => data.issues.filter((i) => i.status === 'in_progress'), [data.issues]);
  const activity = useMemo<Activity[]>(
    () =>
      [
        ...data.issues.map((item) => ({ kind: 'issue' as const, at: item.updatedAt, item })),
        ...data.pullRequests.map((item) => ({ kind: 'pr' as const, at: item.updatedAt, item })),
      ]
        .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
        .slice(0, 5),
    [data],
  );
  const remaining = stats.inProgress + stats.todo;
  const weekTotal = stats.doneThisWeek + remaining;
  const progress = weekTotal === 0 ? 0 : stats.doneThisWeek / weekTotal;
  const percent = Math.round(progress * 100);

  return (
    // Unfolded: two panes split at the fold. Left (summary) stays put, right (details) scrolls.
    <div className="home">
      <div className="home__main">
        <ScreenHeader
          eyebrow="mingdom"
          title={headline(data)}
          fetchedAt={data.fetchedAt}
          loading={loading}
          onRefresh={refresh}
        />
        <m.div className="stack" variants={listVariants} initial="hidden" animate="show">
          <MyApps projects={data.projects} />

          <div className="overview">
            <Card
              className="hero"
              label={`이번 주 진행률 ${percent}%`}
              onClick={() => navigate('tasks')}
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
                onClick={() => navigate('tasks')}
              />
              <Stat
                label="할 일"
                value={stats.todo}
                tone="neutral"
                onClick={() => navigate('tasks')}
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
        </m.div>
      </div>

      <m.div className="stack home__side" variants={listVariants} initial="hidden" animate="show">
        <m.section variants={itemVariants} className="section" aria-labelledby="now-title">
          <h2 id="now-title">지금 하는 일</h2>
          {doing.length === 0 ? (
            <div className="list">
              <Empty
                emoji="☕️"
                title="지금 하는 작업은 없어요"
                body="새 일을 맡기면 여기에 바로 보여요."
              />
            </div>
          ) : (
            <div className="work-grid">
              {doing.map((issue) => (
                <WorkCard key={issue.number} issue={issue} categoryName={names(issue.category)} />
              ))}
            </div>
          )}
        </m.section>

        <m.section variants={itemVariants} className="section" aria-labelledby="cat-title">
          <h2 id="cat-title">분류별 현황</h2>
          <div className="cat-grid">
            {data.categories.map((cat) => (
              <CategoryCard
                key={cat.key}
                category={cat}
                onClick={() => navigate('tasks', { category: cat.key })}
              />
            ))}
          </div>
        </m.section>

        <m.section variants={itemVariants} className="section" aria-labelledby="activity-title">
          <h2 id="activity-title">최근 활동</h2>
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
    </div>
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

function CategoryCard({ category, onClick }: { category: Category; onClick: () => void }) {
  const { todo, inProgress, done } = category.counts;
  const total = todo + inProgress + done || 1;
  return (
    <Card
      className="cat"
      label={`${category.name}: 진행 중 ${inProgress}, 할 일 ${todo}, 완료 ${done}`}
      onClick={onClick}
    >
      <p className="cat__name">{category.name}</p>
      {category.description && <p className="cat__desc">{category.description}</p>}
      <div className="cat__bar" aria-hidden>
        {done > 0 && (
          <span className="cat__seg cat__seg--done" style={{ flexGrow: done / total }} />
        )}
        {inProgress > 0 && (
          <span className="cat__seg cat__seg--doing" style={{ flexGrow: inProgress / total }} />
        )}
        {todo > 0 && (
          <span className="cat__seg cat__seg--todo" style={{ flexGrow: todo / total }} />
        )}
      </div>
      <p className="cat__counts" aria-hidden>
        <span className="is-doing">진행 {inProgress}</span>
        <span>할 일 {todo}</span>
        <span className="is-done">완료 {done}</span>
      </p>
    </Card>
  );
}

function WorkCard({ issue, categoryName }: { issue: Issue; categoryName: string }) {
  return (
    <m.a
      variants={itemVariants}
      layout="position"
      className={`work work--${issue.status}`}
      href={issue.url}
      target="_blank"
      rel="noopener noreferrer"
      whileTap={{ scale: 0.97 }}
      transition={spring}
    >
      <p className="work__title">{issue.title}</p>
      {issue.summary && <p className="work__summary">{issue.summary}</p>}
      <p className="work__meta">
        {issue.blocked && issue.status !== 'done' && (
          <span className="badge badge--blocked">막힘</span>
        )}
        <span className="chip">{categoryName}</span>
        <span>
          #{issue.number} · {relativeTimeKo(issue.closedAt ?? issue.updatedAt)}
        </span>
      </p>
    </m.a>
  );
}

function useCategoryNames(categories: Category[]) {
  return useMemo(() => {
    const map = new Map(categories.map((c) => [c.key, c.name]));
    return (key: string) => map.get(key) ?? key;
  }, [categories]);
}

/* ───────────── Tasks (board) ───────────── */

const COLUMNS: IssueStatus[] = ['in_progress', 'todo', 'done'];
const DONE_LIMIT = 12;
const ALL = 'all';

export function TasksScreen({ data, loading, refresh, taskCategory }: ScreenProps) {
  const names = useCategoryNames(data.categories);
  const [category, setCategory] = useState<string>(taskCategory ?? ALL);

  const columns = useMemo(() => {
    const out: Record<IssueStatus, Issue[]> = { in_progress: [], todo: [], done: [] };
    for (const issue of data.issues) {
      if (category === ALL || issue.category === category) out[issue.status].push(issue);
    }
    return out;
  }, [data.issues, category]);

  const options = [{ key: ALL, name: '전체' }, ...data.categories];
  // Folded phone: one column at a time. Starts on the work in progress, or the to-dos.
  const [picked, setPicked] = useState<IssueStatus | null>(null);
  const current: IssueStatus = picked ?? (columns.in_progress.length > 0 ? 'in_progress' : 'todo');

  return (
    <>
      <ScreenHeader
        title="할 일"
        fetchedAt={data.fetchedAt}
        loading={loading}
        onRefresh={refresh}
      />
      <LayoutGroup id="task-category">
        <div className="chips" role="radiogroup" aria-label="분류">
          {options.map((o) => (
            <button
              key={o.key}
              type="button"
              role="radio"
              aria-checked={category === o.key}
              className={`chips__item ${category === o.key ? 'is-active' : ''}`}
              onClick={() => setCategory(o.key)}
            >
              {category === o.key && (
                <m.span layoutId="chip-pill" className="chips__pill" transition={spring} />
              )}
              <span className="chips__text">{o.name}</span>
            </button>
          ))}
        </div>
      </LayoutGroup>

      <LayoutGroup id="board-view">
        <div className="segments" role="radiogroup" aria-label="보드 칸">
          {COLUMNS.map((status) => (
            <button
              key={status}
              type="button"
              role="radio"
              aria-checked={current === status}
              className={`segments__item ${current === status ? 'is-active' : ''}`}
              onClick={() => setPicked(status)}
            >
              {current === status && (
                <m.span layoutId="segment-pill" className="segments__pill" transition={spring} />
              )}
              <span className="segments__text">
                {STATUS_LABEL[status]}{' '}
                <span className="segments__count">{columns[status].length}</span>
              </span>
            </button>
          ))}
        </div>
      </LayoutGroup>

      <div className="board">
        {COLUMNS.map((status) => {
          const items = columns[status];
          const shown = status === 'done' ? items.slice(0, DONE_LIMIT) : items;
          return (
            <section
              key={status}
              className={`column column--${status} ${current === status ? 'is-current' : ''}`}
              aria-label={`${STATUS_LABEL[status]} ${items.length}개`}
            >
              <header className="column__head" aria-hidden>
                <StatusDot status={status} />
                <span className="column__title">{STATUS_LABEL[status]}</span>
                <span className="column__count">{items.length}</span>
              </header>
              <m.div
                key={category}
                className="column__list"
                variants={listVariants}
                initial="hidden"
                animate="show"
              >
                <AnimatePresence initial={false}>
                  {shown.map((issue) => (
                    <WorkCard
                      key={issue.number}
                      issue={issue}
                      categoryName={names(issue.category)}
                    />
                  ))}
                </AnimatePresence>
                {items.length === 0 && (
                  <p className="column__empty">
                    {status === 'in_progress'
                      ? '진행 중인 작업이 없어요'
                      : status === 'todo'
                        ? '할 일이 없어요'
                        : '아직 완료한 작업이 없어요'}
                  </p>
                )}
                {items.length > shown.length && (
                  <p className="column__more">최근 {shown.length}개만 보여요</p>
                )}
              </m.div>
            </section>
          );
        })}
      </div>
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
        <m.div className="list list--pulls" variants={listVariants} initial="hidden" animate="show">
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

/* ───────────── My apps (the super-app launcher) ───────────── */

function MyApps({ projects }: { projects: Overview['projects'] }) {
  const apps = useMemo(() => launcherApps(projects), [projects]);
  const install = useInstall();
  return (
    <m.section variants={itemVariants} className="section launcher" aria-labelledby="apps-title">
      <div className="section__head">
        <h2 id="apps-title">내 앱</h2>
        {install && (
          <m.button
            type="button"
            className="pill-button"
            whileTap={{ scale: 0.94 }}
            onClick={() => void install()}
          >
            앱으로 설치
          </m.button>
        )}
      </div>
      {apps.length === 0 ? (
        <div className="list">
          <Empty
            emoji="📱"
            title="아직 열 수 있는 앱이 없어요"
            body="앱을 배포하면 여기에 생겨요."
          />
        </div>
      ) : (
        <div className="launcher__grid">
          {apps.map((app) => (
            <m.a
              key={app.slug}
              className="launcher__app"
              href={app.url ?? undefined}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${app.name} 열기`}
              whileTap={{ scale: 0.92 }}
            >
              <span className="launcher__icon" aria-hidden>
                {app.icon}
              </span>
              <span className="launcher__name">{app.name}</span>
            </m.a>
          ))}
        </div>
      )}
    </m.section>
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
