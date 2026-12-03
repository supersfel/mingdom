import { lazy, type ComponentType, type ReactNode } from 'react';
import {
  HomeScreen,
  ProjectsScreen,
  PullsScreen,
  TasksScreen,
  type ScreenProps,
} from './screens.tsx';

// The trips tab (and its trip data) loads only when opened, so home stays light.
const TripsScreen = lazy(() => import('./trips.tsx').then((mod) => ({ default: mod.TripsScreen })));

export interface TabDefinition {
  id: string;
  label: string;
  icon: ReactNode;
  Screen: ComponentType<ScreenProps>;
}

const icon = (d: string) => (
  <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden>
    <path
      d={d}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/**
 * The bottom tab bar is driven by this list.
 * To add a new tab: write a screen component and append an entry here.
 */
export const TABS: TabDefinition[] = [
  {
    id: 'home',
    label: '홈',
    icon: icon('M4 11.5 12 5l8 6.5V19a1 1 0 0 1-1 1h-4v-5h-6v5H5a1 1 0 0 1-1-1z'),
    Screen: HomeScreen,
  },
  {
    id: 'tasks',
    label: '할 일',
    icon: icon('M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01'),
    Screen: TasksScreen,
  },
  {
    id: 'pulls',
    label: 'PR',
    icon: icon('M6 4v16M18 20v-9a4 4 0 0 0-4-4h-4m0 0 3-3m-3 3 3 3'),
    Screen: PullsScreen,
  },
  {
    id: 'projects',
    label: '프로젝트',
    icon: icon('M4 5h7v7H4zM13 5h7v7h-7zM4 14h7v5H4zM13 14h7v5h-7z'),
    Screen: ProjectsScreen,
  },
  {
    id: 'trips',
    label: '여행',
    icon: icon('M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M4 7h16v12H4zM4 12h16'),
    Screen: TripsScreen,
  },
];
