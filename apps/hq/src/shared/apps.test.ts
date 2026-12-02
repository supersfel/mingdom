import { describe, expect, it } from 'vitest';
import { launcherApps } from './apps.ts';
import type { ProjectCard } from './types.ts';

const card = (over: Partial<ProjectCard>): ProjectCard => ({
  slug: 'x',
  name: 'X',
  status: '운영',
  url: 'https://x.example.dev',
  icon: 'X',
  summary: '',
  ...over,
});

describe('launcherApps (the "내 앱" shortcuts)', () => {
  it('lists apps that have an address, except the dashboard itself', () => {
    const apps = launcherApps([
      card({ slug: 'hq', name: '관리 대시보드' }),
      card({ slug: 'bungeoppang', name: '붕어빵 가게' }),
      card({ slug: 'draft', url: null }),
    ]);
    expect(apps.map((a) => a.slug)).toEqual(['bungeoppang']);
  });

  it('hides stopped apps', () => {
    expect(launcherApps([card({ slug: 'old', status: '중단' })])).toEqual([]);
  });
});
