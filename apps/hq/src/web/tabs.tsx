import type { ComponentType, ReactNode } from 'react';
import {
  HomeScreen,
  ProjectsScreen,
  PullsScreen,
  TasksScreen,
  type ScreenProps,
} from './screens.tsx';
import { ReelsScreen } from './reels.tsx';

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
    id: 'reels',
    label: '릴스',
    icon: icon(
      'M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM10 9v6l5-3z',
    ),
    Screen: ReelsScreen,
  },
];
