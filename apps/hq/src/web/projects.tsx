import { m } from 'motion/react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { launcherApps } from '../shared/apps.ts';
import { reelsLive, tripLive, type ReelsLive, type TripLive } from '../shared/live.ts';
import type { Reel, ReelRequest } from '../shared/reels.ts';
import type { Overview } from '../shared/types.ts';
import { AppViewer, type ViewedApp } from './AppViewer.tsx';
import { Card, itemVariants } from './ui.tsx';

/** The projects tab home (#280): every app on top (easy to reach), live news below. */

export type InApp = 'travel' | 'reels';

const GRADIENTS: Record<string, string> = {
  reels: 'linear-gradient(135deg, #ff7a59, #ff3d77)',
  travel: 'linear-gradient(135deg, #4fa3ff, #3d6bff)',
  bungeoppang: 'linear-gradient(135deg, #ffc65a, #ff9b3d)',
};
const FALLBACK = 'linear-gradient(135deg, #6fd3a8, #2bb07a)';

function useReelsLive(): ReelsLive | null {
  const [live, setLive] = useState<ReelsLive | null>(null);
  useEffect(() => {
    const ctrl = new AbortController();
    fetch('/api/reels', { signal: ctrl.signal })
      .then(async (res) => {
        if (!res.ok) return;
        const body = (await res.json()) as {
          reels?: Reel[];
          requests?: ReelRequest[];
          ops?: { perDay?: number } | null;
        };
        setLive(
          reelsLive(
            {
              reels: Array.isArray(body.reels) ? body.reels : [],
              requests: Array.isArray(body.requests) ? body.requests : [],
              perDay: body.ops?.perDay ?? null,
            },
            new Date(),
          ),
        );
      })
      .catch(() => {}); // the card just stays hidden; the reels screen shows the error
    return () => ctrl.abort();
  }, []);
  return live;
}

type TripCard = TripLive & { id: string };

function useTripLive(): TripCard | null {
  const [live, setLive] = useState<TripCard | null>(null);
  useEffect(() => {
    const ctrl = new AbortController();
    // Trip data is big: load it only when the projects tab is open.
    void import('@mingdom/trips').then(async (t) => {
      const today = t.toLocalDate(new Date());
      const trip = t.TRIPS.find((x) => tripLive(x, today) !== null);
      if (!trip || ctrl.signal.aborted) return;
      setLive({ id: trip.id, ...tripLive(trip, today)! });
      // Then how much is packed (#349) before leaving, or what is next today while travelling
      // (#379); the card just keeps its first line if this fails.
      const day = trip.days.find((d) => d.date === today);
      if (!day && !trip.packing?.length) return;
      try {
        const res = await fetch(`/api/trips/${trip.id}`, { signal: ctrl.signal });
        if (!res.ok) return;
        const saved = (await res.json()) as {
          entries?: { id: string; kind: string; title: string }[];
          course?: Record<string, string[]>;
        };
        const course = saved.course ?? {};
        const rows = t.packList(
          trip.packing ?? [],
          (saved.entries ?? []).filter((e) => e.kind === 'pack'),
        );
        const packed = t.packProgress(rows, course);
        const at = new Date();
        const next = day
          ? t.nextUp(
              t.dayTimeline(day, course[day.date] ?? [], t.PLACES),
              t.PLACES,
              at.getHours() * 60 + at.getMinutes(),
            )
          : undefined;
        if (!ctrl.signal.aborted) setLive({ id: trip.id, ...tripLive(trip, today, packed, next)! });
      } catch {
        // Offline or aborted: keep the D-day line.
      }
    });
    return () => ctrl.abort();
  }, []);
  return live;
}

export function ProjectsHome({
  projects,
  onOpen,
}: {
  projects: Overview['projects'];
  onOpen: (name: InApp, sub?: string) => void;
}) {
  const apps = useMemo(() => launcherApps(projects), [projects]);
  const [viewing, setViewing] = useState<ViewedApp | null>(null);
  const close = useCallback(() => setViewing(null), []);
  const reels = useReelsLive();
  const trip = useTripLive();
  const building = projects.filter((p) => !p.url);

  return (
    <>
      <m.section variants={itemVariants} className="section" aria-labelledby="all-apps-title">
        <div className="section__head">
          <h2 id="all-apps-title">모든 앱</h2>
        </div>
        <div className="launcher__grid apps-grid">
          <Tile
            name="릴스"
            icon="🎬"
            bg={GRADIENTS.reels!}
            badge={reels?.today}
            onOpen={() => onOpen('reels')}
          />
          <Tile name="여행" icon="✈️" bg={GRADIENTS.travel!} onOpen={() => onOpen('travel')} />
          {apps.map((app) => (
            <Tile
              key={app.slug}
              name={app.name}
              icon={app.icon}
              bg={GRADIENTS[app.slug] ?? FALLBACK}
              onOpen={() => app.url && setViewing({ name: app.name, url: app.url })}
            />
          ))}
        </div>
      </m.section>

      {(reels || trip) && (
        <m.section variants={itemVariants} className="section" aria-labelledby="live-title">
          <div className="section__head">
            <h2 id="live-title">지금</h2>
          </div>
          <div className="live-cards">
            {reels && (
              <Card className="live" label="릴스 소식 보기" onClick={() => onOpen('reels')}>
                <p className="live__kicker">🎬 릴스</p>
                <p className="live__big">
                  오늘 {reels.today}개
                  {reels.perDay !== null && (
                    <span className="live__small"> / 하루 {reels.perDay}개</span>
                  )}
                </p>
                <p className="live__line">{reels.line}</p>
                {reels.thumbs.length > 0 && (
                  <div className="live__thumbs" aria-hidden>
                    {reels.thumbs.map((src, i) => (
                      <img key={i} src={src} alt="" loading="lazy" />
                    ))}
                  </div>
                )}
              </Card>
            )}
            {trip && (
              <Card
                className="live"
                label="여행 일정 보기"
                onClick={() => onOpen('travel', trip.id)}
              >
                <p className="live__kicker">✈️ {trip.title}</p>
                <p className="live__big">
                  {trip.big} <span className="live__small">{trip.small}</span>
                </p>
                <p className="live__line">{trip.line}</p>
              </Card>
            )}
          </div>
        </m.section>
      )}

      {projects.length > 0 && (
        <m.section variants={itemVariants} className="section" aria-labelledby="all-projects-title">
          <div className="section__head">
            <h2 id="all-projects-title">프로젝트 현황</h2>
            {building.length > 0 && <span className="chip">만드는 중 {building.length}</span>}
          </div>
          <ul className="list project-rows">
            {projects.map((p) => (
              <li key={p.slug} className="project-row">
                <span className="project-row__icon" aria-hidden>
                  {p.icon || p.name.slice(0, 1)}
                </span>
                <div className="project-row__text">
                  <p className="project-row__name">{p.name}</p>
                  {p.summary && <p className="project-row__summary">{p.summary}</p>}
                </div>
                <span className="chip">{p.status}</span>
              </li>
            ))}
          </ul>
        </m.section>
      )}
      {viewing && createPortal(<AppViewer app={viewing} onClose={close} />, document.body)}
    </>
  );
}

function Tile({
  name,
  icon,
  bg,
  badge,
  onOpen,
}: {
  name: string;
  icon: string;
  bg: string;
  badge?: number | undefined;
  onOpen: () => void;
}) {
  return (
    <m.button
      type="button"
      className="launcher__app"
      aria-label={`${name} 열기`}
      onClick={onOpen}
      whileTap={{ scale: 0.92 }}
    >
      <span className="launcher__icon apps-grid__icon" style={{ background: bg }} aria-hidden>
        {icon}
        {badge ? <span className="apps-grid__badge">{badge}</span> : null}
      </span>
      <span className="launcher__name">{name}</span>
    </m.button>
  );
}
