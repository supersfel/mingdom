import { AnimatePresence, LayoutGroup, m } from 'motion/react';
import { Suspense, lazy, useCallback, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { AppViewer, type ViewedApp } from './AppViewer.tsx';
import { launcherApps } from '../shared/apps.ts';
import { retryAfterDeploy } from './reload-on-stale.ts';
import { ProjectsHome } from './projects.tsx';
import { displayLabels } from '../shared/labels.ts';
import { doneRecently, prTitle, recentActivity, ticketTitle } from '../shared/ticket.ts';
import { relativeTimeKo } from '../shared/time.ts';
import type { Category, IssueStatus, Overview, PullRequest } from '../shared/types.ts';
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
import { useHashChange } from './use-hash-change.ts';
import { addTask, moveTask, TASK_DRAFT, TaskForm } from './task-edit.tsx';
import { hasDraft, useSending } from './trips-draft.ts';
import {
  BottomSheet,
  NowCard,
  STATUS_LABEL,
  TicketDetail,
  TicketRow,
  toTicketView,
  useWide,
  type TicketView,
} from './tickets.tsx';

// The trips project (and its trip data) loads only when opened, so home stays light.
const TripsScreen = lazy(() =>
  retryAfterDeploy(() => import('./trips.tsx')).then((mod) => ({ default: mod.TripsScreen })),
);
const ReelsScreen = lazy(() =>
  retryAfterDeploy(() => import('./reels.tsx')).then((mod) => ({ default: mod.ReelsScreen })),
);

export interface ScreenProps {
  data: Overview;
  loading: boolean;
  refresh: () => void;
  navigate: (tab: string, options?: { category?: string }) => void;
  taskCategory?: string | undefined;
}

/* ───────────── Home ───────────── */

function headline({ stats }: Overview): string {
  if (stats.blocked > 0) return `막힌 작업이 ${stats.blocked}개 있어요`;
  if (stats.inProgress > 0) return `지금 ${stats.inProgress}개 작업을\n하고 있어요`;
  if (stats.todo > 0) return `할 일 ${stats.todo}개가\n기다리고 있어요`;
  return '모든 일을 끝냈어요\n새 작업을 맡겨주세요';
}

export function HomeScreen({ data, loading, refresh, navigate }: ScreenProps) {
  const { stats } = data;
  const names = useCategoryNames(data.categories);
  const [openNumber, setOpenNumber] = useState<number | null>(null);
  const closeSheet = useCallback(() => setOpenNumber(null), []);
  const openIssue = data.issues.find((i) => i.number === openNumber);
  const doing = useMemo(() => data.issues.filter((i) => i.status === 'in_progress'), [data.issues]);
  const doneToday = useMemo(
    () => doneRecently(data.issues, new Date(data.fetchedAt)),
    [data.issues, data.fetchedAt],
  );
  // Not again what "지금 하는 일" and "최근 끝낸 일" right above already list (#726).
  const activity = useMemo(
    () =>
      recentActivity(
        data.issues,
        data.pullRequests,
        new Set([...doing, ...doneToday].map((i) => i.number)),
      ),
    [data.issues, data.pullRequests, doing, doneToday],
  );
  // Things only the user can do, kept by Claude in needs:user issues (#325).
  const asks = useMemo(
    () =>
      data.issues.flatMap((i) =>
        i.status === 'done' ? [] : (i.asks ?? []).map((text) => ({ number: i.number, text })),
      ),
    [data.issues],
  );
  // The headline says "막힌 작업이 N개"; this says which ones (#678).
  const stuck = useMemo(
    () => data.issues.filter((i) => i.blocked && i.status !== 'done'),
    [data.issues],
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
          {asks.length > 0 && (
            <m.section
              variants={itemVariants}
              className="section asks"
              aria-labelledby="asks-title"
            >
              <h2 id="asks-title">확인해 주세요</h2>
              <ul className="asks__list">
                {asks.map(({ number, text }) => (
                  <li key={`${number}-${text}`}>
                    <m.button
                      type="button"
                      className="asks__item"
                      whileTap={{ scale: 0.97 }}
                      onClick={() => setOpenNumber(number)}
                    >
                      <span className="asks__dot" aria-hidden />
                      <span>{text}</span>
                    </m.button>
                  </li>
                ))}
              </ul>
            </m.section>
          )}
          {stuck.length > 0 && (
            <m.section
              variants={itemVariants}
              className="section asks"
              aria-labelledby="stuck-title"
            >
              <h2 id="stuck-title">막힌 일</h2>
              <ul className="asks__list">
                {stuck.map((issue) => (
                  <li key={issue.number}>
                    <m.button
                      type="button"
                      className="asks__item"
                      whileTap={{ scale: 0.97 }}
                      onClick={() => setOpenNumber(issue.number)}
                    >
                      <span className="asks__dot asks__dot--blocked" aria-hidden />
                      <span className="asks__text">
                        <span>{ticketTitle(issue.title)}</span>
                        <span className="asks__meta">
                          #{issue.number} · {names(issue.category)}
                        </span>
                      </span>
                    </m.button>
                  </li>
                ))}
              </ul>
            </m.section>
          )}
          <MyApps projects={data.projects} onOpenProject={(name) => navigate(`projects/${name}`)} />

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
                label="할 일"
                value={stats.todo}
                tone="neutral"
                onClick={() => navigate('tasks')}
              />
              <Stat
                label="진행 중"
                value={stats.inProgress}
                tone="blue"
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
                <NowCard
                  key={issue.number}
                  ticket={toTicketView(issue, data.projects, names(issue.category))}
                  onOpen={() => setOpenNumber(issue.number)}
                />
              ))}
            </div>
          )}
        </m.section>

        {doneToday.length > 0 && (
          <m.section variants={itemVariants} className="section" aria-labelledby="done-title">
            <h2 id="done-title">최근 끝낸 일</h2>
            <m.ul
              className="ticket-list"
              aria-label="최근 끝낸 일 목록"
              variants={listVariants}
              initial="hidden"
              animate="show"
            >
              {doneToday.map((issue) => (
                <TicketRow
                  key={issue.number}
                  ticket={toTicketView(issue, data.projects, names(issue.category))}
                  selected={false}
                  onOpen={() => setOpenNumber(issue.number)}
                />
              ))}
            </m.ul>
          </m.section>
        )}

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
                      title={ticketTitle(a.item.title)}
                      meta={`이슈 #${a.item.number} · ${names(a.item.category)} · ${relativeTimeKo(a.at)}`}
                      blocked={a.item.blocked && a.item.status !== 'done'}
                    />
                  </LinkRow>
                ) : (
                  <LinkRow key={`p${a.item.number}`} href={a.item.url}>
                    <PrIcon state={a.item.state} />
                    <RowText
                      title={prTitle(a.item.title).title}
                      meta={`PR #${a.item.number} · ${relativeTimeKo(a.at)}`}
                    />
                  </LinkRow>
                ),
              )}
            </div>
          )}
        </m.section>
      </m.div>
      <BottomSheet open={openIssue !== undefined} onClose={closeSheet}>
        {(titleId) =>
          openIssue && (
            <TicketDetail
              ticket={toTicketView(openIssue, data.projects, names(openIssue.category))}
              titleId={titleId}
            />
          )
        }
      </BottomSheet>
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

function useCategoryNames(categories: Category[]) {
  return useMemo(() => {
    const map = new Map(categories.map((c) => [c.key, c.name]));
    return (key: string) => map.get(key) ?? key;
  }, [categories]);
}

/* ───────────── Tasks (list + detail) ───────────── */

// The way work flows: waiting → being done → finished.
const STATUSES: IssueStatus[] = ['todo', 'in_progress', 'done'];
const DONE_LIMIT = 12;
const ALL = 'all';
const EMPTY: Record<IssueStatus, string> = {
  in_progress: '진행 중인 작업이 없어요',
  todo: '할 일이 없어요',
  done: '아직 완료한 작업이 없어요',
};

export function TasksScreen({ data, loading, refresh, taskCategory }: ScreenProps) {
  const names = useCategoryNames(data.categories);
  const wide = useWide();
  const [category, setCategory] = useState<string>(taskCategory ?? ALL);
  const [picked, setPicked] = useState<IssueStatus | null>(null);
  const [openNumber, setOpenNumber] = useState<number | null>(null);

  const tickets = useMemo(() => {
    const out = new Map<number, TicketView>();
    for (const issue of data.issues) {
      out.set(issue.number, toTicketView(issue, data.projects, names(issue.category)));
    }
    return out;
  }, [data.issues, data.projects, names]);

  const columns = useMemo(() => {
    const out: Record<IssueStatus, TicketView[]> = { in_progress: [], todo: [], done: [] };
    for (const ticket of tickets.values()) {
      if (category === ALL || ticket.issue.category === category)
        out[ticket.issue.status].push(ticket);
    }
    // Always-open logs and ask lists go last: real work first (#654). Sort is stable.
    for (const list of Object.values(out))
      list.sort((a, b) => Number(!!a.issue.ongoing) - Number(!!b.issue.ongoing));
    return out;
  }, [tickets, category]);

  // Starts on the work in progress, or the to-dos.
  const current: IssueStatus = picked ?? (columns.in_progress.length > 0 ? 'in_progress' : 'todo');
  const items = columns[current];
  const shown = current === 'done' ? items.slice(0, DONE_LIMIT) : items;
  // Counts are work only, like the home screen: always-open logs are listed but not counted (#654).
  const work = (list: TicketView[]) => list.filter((t) => !t.issue.ongoing).length;
  const left = work(columns.in_progress) + work(columns.todo);
  // Only the latest 100 closed issues are listed (#640): the whole-repo count comes from the
  // server; one area can only count what is listed, so it says "최근" once the list is cut.
  const listedDone = useMemo(
    () => data.issues.filter((i) => i.status === 'done').length,
    [data.issues],
  );
  const doneTotal = Math.max(data.doneTotal ?? 0, listedDone);
  // With the server's per-area count (#642) one area is exact too; without it, only what is listed.
  const areaDone = data.categoryDone?.[category];
  const doneCount = category === ALL ? doneTotal : Math.max(columns.done.length, areaDone ?? 0);
  const donePartial = category !== ALL && !data.categoryDone && doneTotal > listedDone;
  const counts: Record<IssueStatus, number> = {
    in_progress: work(columns.in_progress),
    todo: work(columns.todo),
    done: doneCount,
  };

  // Unfolded: the right pane always shows one ticket (the picked one, else the first).
  const selected =
    (openNumber !== null ? shown.find((t) => t.issue.number === openNumber) : undefined) ??
    (wide ? shown[0] : undefined);
  const sheetTicket = openNumber !== null ? tickets.get(openNumber) : undefined;
  const closeSheet = useCallback(() => setOpenNumber(null), []);
  const [adding, setAdding] = useState(false);
  const stopAdding = useCallback(() => setAdding(false), []);
  const onAdd = useCallback(
    async (task: Parameters<typeof addTask>[0]) => {
      await addTask(task);
      setPicked('todo');
      refresh();
    },
    [refresh],
  );
  const adder = useSending(onAdd);
  const onMove = useCallback(
    async (number: number, status: IssueStatus) => {
      await moveTask(number, status);
      refresh();
    },
    [refresh],
  );

  const options = [{ key: ALL, name: '전체' }, ...data.categories];

  return (
    <div className="tasks">
      <div className="tasks__main">
        <ScreenHeader
          title="할 일"
          fetchedAt={data.fetchedAt}
          loading={loading}
          onRefresh={refresh}
        />
        <p className="screen-lead">
          {left > 0 ? `남은 일 ${left}개` : '남은 일이 없어요'}
          {doneCount > 0 && ` · ${donePartial ? '최근 ' : ''}끝낸 일 ${doneCount}개`}
        </p>
        <m.button
          type="button"
          className="task-add"
          whileTap={{ scale: 0.97 }}
          onClick={() => setAdding(true)}
        >
          {adder.state === 'failed' ? (
            '추가하지 못했어요 · 다시 보내기'
          ) : !adding && adder.state === 'idle' && hasDraft(TASK_DRAFT) ? (
            '적던 할 일 이어 쓰기'
          ) : (
            <>
              <span aria-hidden>＋</span> 할 일 추가
            </>
          )}
        </m.button>
        <BottomSheet open={adding} onClose={stopAdding}>
          {(titleId) => (
            <TaskForm titleId={titleId} state={adder.state} onAdd={adder.run} onDone={stopAdding} />
          )}
        </BottomSheet>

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

        <LayoutGroup id="task-status">
          <div className="segments" role="radiogroup" aria-label="상태">
            {STATUSES.map((status) => (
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
                  {STATUS_LABEL[status]} <span className="segments__count">{counts[status]}</span>
                </span>
              </button>
            ))}
          </div>
        </LayoutGroup>

        {shown.length > 0 ? (
          <m.ul
            key={`${category}-${current}`}
            className="ticket-list"
            aria-label={STATUS_LABEL[current]}
            variants={listVariants}
            initial="hidden"
            animate="show"
          >
            {shown.map((ticket) => (
              <TicketRow
                key={ticket.issue.number}
                ticket={ticket}
                selected={wide && selected?.issue.number === ticket.issue.number}
                onOpen={() => setOpenNumber(ticket.issue.number)}
              />
            ))}
          </m.ul>
        ) : (
          <div className="ticket-empty" role="list" aria-label={STATUS_LABEL[current]}>
            <span aria-hidden className="ticket-empty__emoji">
              {current === 'done' ? '🌱' : '🎉'}
            </span>
            {EMPTY[current]}
          </div>
        )}
        {items.length > shown.length && (
          <p className="ticket-more">최근 {shown.length}개만 보여요</p>
        )}
      </div>

      {wide && (
        <section className="tasks__side" aria-label="작업 상세">
          <AnimatePresence mode="wait" initial={false}>
            {selected ? (
              <m.div
                key={selected.issue.number}
                className="tasks__detail"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8, transition: { duration: 0.12 } }}
                transition={spring}
              >
                <TicketDetail ticket={selected} onMove={onMove} />
              </m.div>
            ) : (
              <m.p
                key="none"
                className="tasks__none"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
              >
                왼쪽에서 작업을 고르면 여기에 자세히 보여요
              </m.p>
            )}
          </AnimatePresence>
        </section>
      )}

      {!wide && (
        <BottomSheet open={sheetTicket !== undefined} onClose={closeSheet}>
          {(titleId) =>
            sheetTicket && <TicketDetail ticket={sheetTicket} titleId={titleId} onMove={onMove} />
          }
        </BottomSheet>
      )}
    </div>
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
          {data.pullRequests.map((pr) => {
            const { title, tag } = prTitle(pr.title);
            return (
              <LinkRow key={pr.number} href={pr.url}>
                <PrIcon state={pr.state} />
                <div className="row__text">
                  <p className="row__title">{title}</p>
                  <p className="row__meta">
                    <span className={`badge badge--${pr.state}`}>{PR_STATE_LABEL[pr.state]}</span>
                    {tag && <span className="row__tag">{tag}</span>}#{pr.number} ·{' '}
                    {relativeTimeKo(pr.mergedAt ?? pr.updatedAt)}
                    {(pr.additions > 0 || pr.deletions > 0) && (
                      <span className="diff">
                        {pr.additions > 0 && <span className="diff__add">+{pr.additions}</span>}
                        {pr.deletions > 0 && <span className="diff__del">−{pr.deletions}</span>}
                      </span>
                    )}
                  </p>
                </div>
              </LinkRow>
            );
          })}
        </m.div>
      )}
    </>
  );
}

/* ───────────── Projects ───────────── */

/** A project named in the address (#projects/reels), e.g. when a notification is tapped. */
export function projectFromAddress(hash: string): 'travel' | 'reels' | null {
  const name = hash.replace(/^#/, '').split('/')[1];
  return name === 'travel' || name === 'reels' ? name : null;
}

export function ProjectsScreen({ data, loading, refresh }: ScreenProps) {
  const [opened, setOpened] = useState<'travel' | 'reels' | null>(() =>
    projectFromAddress(window.location.hash),
  );
  // The address follows the open project, so a refresh (or a notification) lands in the same place.
  // `sub` opens a page inside the project, e.g. the trip a live card points to.
  const open = useCallback((name: 'travel' | 'reels' | null, sub?: string) => {
    setOpened(name);
    const address = name ? `#projects/${name}${sub ? `/${sub}` : ''}` : '#projects';
    window.history.replaceState(window.history.state, '', address);
  }, []);
  const exit = useCallback(() => open(null), [open]);
  // Same for a project named by a notification while this tab is already showing.
  useHashChange(() => setOpened(projectFromAddress(window.location.hash)));
  if (opened === 'reels')
    return (
      <Suspense fallback={<p className="trip-empty">불러오는 중…</p>}>
        <ReelsScreen onExit={exit} />
      </Suspense>
    );
  if (opened === 'travel')
    return (
      <Suspense fallback={<p className="trip-empty">불러오는 중…</p>}>
        <TripsScreen data={data} loading={loading} refresh={refresh} onExit={exit} />
      </Suspense>
    );
  return (
    <>
      <ScreenHeader
        title="프로젝트"
        fetchedAt={data.fetchedAt}
        loading={loading}
        onRefresh={refresh}
      />
      <m.div className="stack" variants={listVariants} initial="hidden" animate="show">
        <ProjectsHome projects={data.projects} onOpen={open} />
      </m.div>
    </>
  );
}

/* ───────────── My apps (the super-app launcher) ───────────── */

const INNER_APPS = [
  { key: 'reels', name: '릴스', icon: '🎬' },
  { key: 'travel', name: '여행', icon: '✈️' },
] as const;

function MyApps({
  projects,
  onOpenProject,
}: {
  projects: Overview['projects'];
  /** Projects that live inside hq (릴스, 여행): one tap from home instead of via 프로젝트. */
  onOpenProject: (name: 'reels' | 'travel') => void;
}) {
  const apps = useMemo(() => launcherApps(projects), [projects]);
  const install = useInstall();
  const [viewing, setViewing] = useState<ViewedApp | null>(null);
  const close = useCallback(() => setViewing(null), []);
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
      <div className="launcher__grid">
        {INNER_APPS.map((app) => (
          <m.button
            key={app.key}
            type="button"
            className="launcher__app"
            aria-label={`${app.name} 열기`}
            onClick={() => onOpenProject(app.key)}
            whileTap={{ scale: 0.92 }}
          >
            <span className="launcher__icon" aria-hidden>
              {app.icon}
            </span>
            <span className="launcher__name">{app.name}</span>
          </m.button>
        ))}
        {apps.map((app) => (
          <m.a
            key={app.slug}
            className="launcher__app"
            href={app.url ?? undefined}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${app.name} 열기`}
            onClick={(e) => {
              if (!app.url) return;
              // Open inside mingdom (no browser tab with an address bar).
              e.preventDefault();
              setViewing({ name: app.name, url: app.url });
            }}
            whileTap={{ scale: 0.92 }}
          >
            <span className="launcher__icon" aria-hidden>
              {app.icon}
            </span>
            <span className="launcher__name">{app.name}</span>
          </m.a>
        ))}
      </div>
      {viewing && createPortal(<AppViewer app={viewing} onClose={close} />, document.body)}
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
