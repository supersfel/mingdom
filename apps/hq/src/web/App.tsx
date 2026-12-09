import { AnimatePresence, LayoutGroup, LazyMotion, MotionConfig, m } from 'motion/react';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { TABS } from './tabs.tsx';
import { ErrorState, LoginState, Skeleton, ease, spring } from './ui.tsx';
import { useOverview } from './useOverview.ts';
import type { Overview } from '../shared/types.ts';

/** The tab named in the address (#tasks, or #projects/reels from a notification). */
function tabFromAddress(): string {
  const id = window.location.hash.slice(1).split('/')[0] ?? '';
  return TABS.some((t) => t.id === id) ? id : (TABS[0]?.id ?? 'home');
}

/** Stands in for GitHub data on screens that work without it (the trip screen). */
const PENDING_OVERVIEW: Overview = {
  repo: '',
  fetchedAt: '',
  stats: {
    todo: 0,
    inProgress: 0,
    blocked: 0,
    doneThisWeek: 0,
    openPullRequests: 0,
    mergedThisWeek: 0,
  },
  issues: [],
  categories: [],
  pullRequests: [],
  projects: [],
};

const loadMotionFeatures = () => import('./motion-features.ts').then((mod) => mod.default);

export function App() {
  const [tabId, setTabId] = useState(tabFromAddress);
  const [taskCategory, setTaskCategory] = useState<string | undefined>();
  const { data, error, errorReason, needsLogin, loading, refresh } = useOverview();

  const navigate = useCallback((next: string, options?: { category?: string }) => {
    setTaskCategory(options?.category);
    // 'projects/reels' opens a project inside its tab (home's 내 앱 shortcuts).
    setTabId(next.split('/')[0] ?? next);
    // Replace, not push: switching tabs should not pile up back-button steps.
    const address = next === TABS[0]?.id ? window.location.pathname : `#${next}`;
    window.history.replaceState(window.history.state, '', address);
    window.scrollTo({ top: 0 });
  }, []);

  // A notification tapped while the app is open only changes the #part (no reload): follow it.
  useEffect(() => {
    const follow = () => setTabId(tabFromAddress());
    window.addEventListener('hashchange', follow);
    return () => window.removeEventListener('hashchange', follow);
  }, []);

  const tab = TABS.find((t) => t.id === tabId) ?? TABS[0];
  if (!tab) return null;
  const { Screen } = tab;

  // The trip screen needs no GitHub data: open it at once, even when GitHub is slow or down;
  // on the road in Japan the network is the weak part (#373).
  const tripFirst = !data && /^#projects\/travel(\/|$)/.test(window.location.hash);
  const ready = !!data || tripFirst;

  let content;
  if (needsLogin) {
    content = <LoginState />;
  } else if (ready) {
    content = (
      <Suspense fallback={<Skeleton />}>
        <Screen
          data={data ?? PENDING_OVERVIEW}
          loading={loading}
          refresh={refresh}
          navigate={navigate}
          taskCategory={taskCategory}
        />
      </Suspense>
    );
  } else if (error) {
    content = <ErrorState onRetry={refresh} reason={errorReason} />;
  } else {
    content = <Skeleton />;
  }

  return (
    <LazyMotion features={loadMotionFeatures} strict>
      <MotionConfig reducedMotion="user">
        <div className="app">
          <main className="screen">
            <AnimatePresence mode="wait" initial={false}>
              <m.div
                key={`${tab.id}-${needsLogin ? 'login' : ready ? 'ready' : error ? 'error' : 'loading'}`}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease }}
              >
                {content}
              </m.div>
            </AnimatePresence>
          </main>

          {!needsLogin && (
            <nav className="tabbar" aria-label="메인 탭">
              <LayoutGroup id="tabbar">
                <div className="tabbar__inner" role="tablist">
                  {TABS.map((t) => {
                    const active = t.id === tab.id;
                    return (
                      <m.button
                        key={t.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        className={`tabbar__item ${active ? 'is-active' : ''}`}
                        whileTap={{ scale: 0.92 }}
                        onClick={() => {
                          if (!active) navigator.vibrate?.(6);
                          navigate(t.id);
                        }}
                      >
                        {active && (
                          <m.span
                            layoutId="tab-pill"
                            className="tabbar__pill"
                            transition={spring}
                          />
                        )}
                        <span className="tabbar__icon">{t.icon}</span>
                        <span className="tabbar__label">{t.label}</span>
                      </m.button>
                    );
                  })}
                </div>
              </LayoutGroup>
            </nav>
          )}
        </div>
      </MotionConfig>
    </LazyMotion>
  );
}
