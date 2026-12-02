// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from './App.tsx';
import type { Overview } from '../shared/types.ts';

const overview: Overview = {
  repo: 'supersfel/mingdom',
  fetchedAt: '2026-12-02T12:00:00Z',
  stats: {
    todo: 2,
    inProgress: 1,
    blocked: 0,
    doneThisWeek: 3,
    openPullRequests: 1,
    mergedThisWeek: 3,
  },
  issues: [
    {
      number: 6,
      title: '관리 대시보드 만들기',
      url: 'https://github.com/supersfel/mingdom/issues/6',
      status: 'in_progress',
      blocked: false,
      labels: [{ name: 'app:hq', color: '7057FF' }],
      createdAt: '2026-12-02T10:00:00Z',
      updatedAt: '2026-12-02T11:00:00Z',
      closedAt: null,
    },
    {
      number: 7,
      title: '카카오 알림',
      url: 'https://github.com/supersfel/mingdom/issues/7',
      status: 'todo',
      blocked: false,
      labels: [],
      createdAt: '2026-12-02T10:00:00Z',
      updatedAt: '2026-12-02T10:00:00Z',
      closedAt: null,
    },
  ],
  pullRequests: [
    {
      number: 8,
      title: 'feat(hq): 대시보드',
      url: 'https://github.com/supersfel/mingdom/pull/8',
      state: 'open',
      createdAt: '2026-12-02T11:00:00Z',
      updatedAt: '2026-12-02T11:30:00Z',
      mergedAt: null,
      additions: 120,
      deletions: 4,
    },
  ],
  projects: [
    { slug: 'hq', name: '관리 대시보드', status: '개발', url: null, summary: '한눈에 보기' },
  ],
};

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(JSON.stringify(overview), { status: 200 })),
  );
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
  window.matchMedia ??= ((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('App', () => {
  it('shows the summary on the home tab', async () => {
    render(<App />);
    expect(await screen.findByLabelText('진행 중 1개')).toBeInTheDocument();
    expect(screen.getByLabelText('할 일 2개')).toBeInTheDocument();
    // 3 done out of 6 (3 done + 1 in progress + 2 todo)
    expect(screen.getByLabelText('이번 주 진행률 50%')).toBeInTheDocument();
  });

  it('switches tabs from the bottom bar', async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByLabelText('진행 중 1개');

    const nav = screen.getByRole('navigation', { name: '메인 탭' });
    await user.click(within(nav).getByRole('tab', { name: '할 일' }));
    expect(within(nav).getByRole('tab', { name: '할 일' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(await screen.findByRole('heading', { name: '할 일' })).toBeInTheDocument();

    await user.click(within(nav).getByRole('tab', { name: '프로젝트' }));
    expect(await screen.findByText('한눈에 보기')).toBeInTheDocument();
  });

  it('filters tasks by status', async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByLabelText('진행 중 1개');
    await user.click(
      within(screen.getByRole('navigation', { name: '메인 탭' })).getByRole('tab', {
        name: '할 일',
      }),
    );

    await user.click(await screen.findByRole('radio', { name: /^할 일/ }));
    expect(await screen.findByText('카카오 알림')).toBeInTheDocument();
    // The previous list animates out before it is removed.
    await waitFor(() => expect(screen.queryByText('관리 대시보드 만들기')).not.toBeInTheDocument());
  });

  it('asks to sign in with GitHub when the session is missing', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('{}', { status: 401 })),
    );
    render(<App />);
    const login = await screen.findByRole('link', { name: 'GitHub로 로그인' });
    expect(login).toHaveAttribute('href', '/auth/login');
    expect(screen.queryByRole('button', { name: '다시 시도' })).not.toBeInTheDocument();
  });

  it('shows a friendly error with retry when the API fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('{}', { status: 502 })),
    );
    render(<App />);
    expect(await screen.findByText(/불러오지 못했어요/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '다시 시도' })).toBeInTheDocument();
  });
});
