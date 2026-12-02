import { AnimatePresence, LayoutGroup, LazyMotion, MotionConfig, m } from 'motion/react';
import { useCallback, useState } from 'react';
import type { IssueStatus } from '../shared/types.ts';
import { TABS } from './tabs.tsx';
import { ErrorState, LoginState, Skeleton, ease, spring } from './ui.tsx';
import { useOverview } from './useOverview.ts';

const loadMotionFeatures = () => import('./motion-features.ts').then((mod) => mod.default);

export function App() {
  const [tabId, setTabId] = useState(TABS[0]?.id ?? 'home');
  const [taskFilter, setTaskFilter] = useState<IssueStatus | undefined>();
  const { data, error, needsLogin, loading, refresh } = useOverview();

  const navigate = useCallback((next: string, options?: { taskFilter?: IssueStatus }) => {
    setTaskFilter(options?.taskFilter);
    setTabId(next);
    window.scrollTo({ top: 0 });
  }, []);

  const tab = TABS.find((t) => t.id === tabId) ?? TABS[0];
  if (!tab) return null;
  const { Screen } = tab;

  let content;
  if (needsLogin) {
    content = <LoginState />;
  } else if (data) {
    content = (
      <Screen
        data={data}
        loading={loading}
        refresh={refresh}
        navigate={navigate}
        taskFilter={taskFilter}
      />
    );
  } else if (error) {
    content = <ErrorState onRetry={refresh} />;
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
                key={`${tab.id}-${needsLogin ? 'login' : data ? 'ready' : error ? 'error' : 'loading'}`}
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
