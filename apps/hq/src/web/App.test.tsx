// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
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
      summary: '폰에서 보는 현황판을 만든다',
      category: 'app:hq',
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
      summary: '작업이 끝나면 카톡으로 알려준다',
      category: 'etc',
    },
  ],
  categories: [
    {
      key: 'app:hq',
      name: '관리 대시보드',
      description: '한눈에 보기',
      counts: { todo: 0, inProgress: 1, done: 0 },
    },
    {
      key: 'etc',
      name: '기타',
      description: '아직 분류하지 않은 작업',
      counts: { todo: 1, inProgress: 0, done: 0 },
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
    {
      slug: 'hq',
      name: '관리 대시보드',
      status: '개발',
      url: 'https://hq.example.dev',
      icon: '관',
      summary: '한눈에 보기',
    },
    {
      slug: 'bungeoppang',
      name: '붕어빵 가게',
      status: '개발',
      url: 'https://bungeoppang.example.dev',
      icon: '🐟',
      summary: '붕어빵 게임',
    },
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

  it('opens my apps straight from the home tab', async () => {
    render(<App />);
    const apps = await screen.findByRole('region', { name: '내 앱' });
    const link = within(apps).getByRole('link', { name: '붕어빵 가게 열기' });
    expect(link).toHaveAttribute('href', 'https://bungeoppang.example.dev');
    expect(link).toHaveAttribute('rel', expect.stringContaining('noopener'));
    expect(within(apps).queryByRole('link', { name: /관리 대시보드/ })).toBeNull();
  });

  it('offers to install itself when the browser allows it', async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByRole('region', { name: '내 앱' });
    expect(screen.queryByRole('button', { name: '앱으로 설치' })).toBeNull();

    const prompt = vi.fn(async () => {});
    const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
      prompt,
      userChoice: Promise.resolve({ outcome: 'accepted' }),
    });
    act(() => {
      window.dispatchEvent(event);
    });
    expect(event.defaultPrevented).toBe(true);

    await user.click(await screen.findByRole('button', { name: '앱으로 설치' }));
    expect(prompt).toHaveBeenCalledOnce();
    await waitFor(() => expect(screen.queryByRole('button', { name: '앱으로 설치' })).toBeNull());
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

  it('shows what is being worked on, with descriptions and categories', async () => {
    render(<App />);
    const now = await screen.findByRole('region', { name: '지금 하는 일' });
    expect(within(now).getByText('관리 대시보드 만들기')).toBeInTheDocument();
    expect(within(now).getByText('폰에서 보는 현황판을 만든다')).toBeInTheDocument();

    const cats = screen.getByRole('region', { name: '분류별 현황' });
    expect(within(cats).getByText('관리 대시보드')).toBeInTheDocument();
    expect(
      within(cats).getByLabelText('관리 대시보드: 진행 중 1, 할 일 0, 완료 0'),
    ).toBeInTheDocument();
  });

  it('shows in-progress, todo and done side by side on the task board', async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByLabelText('진행 중 1개');
    await user.click(
      within(screen.getByRole('navigation', { name: '메인 탭' })).getByRole('tab', {
        name: '할 일',
      }),
    );

    const doing = await screen.findByRole('region', { name: '진행 중 1개' });
    const todo = screen.getByRole('region', { name: '할 일 1개' });
    expect(screen.getByRole('region', { name: '완료 0개' })).toBeInTheDocument();
    expect(within(doing).getByText('관리 대시보드 만들기')).toBeInTheDocument();
    expect(within(todo).getByText('카카오 알림')).toBeInTheDocument();
    expect(within(todo).getByText('작업이 끝나면 카톡으로 알려준다')).toBeInTheDocument();
  });

  it('splits home into a summary pane and a details pane (unfolded: left and right of the fold)', async () => {
    render(<App />);
    const apps = await screen.findByRole('region', { name: '내 앱' });
    expect(apps.closest('.home__main')).not.toBeNull();
    expect(screen.getByLabelText('이번 주 진행률 50%').closest('.home__main')).not.toBeNull();
    expect(
      screen.getByRole('region', { name: '지금 하는 일' }).closest('.home__side'),
    ).not.toBeNull();
    expect(screen.getByRole('region', { name: '최근 활동' }).closest('.home__side')).not.toBeNull();
  });

  it('on a folded phone, shows one board column at a time with a switch', async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByLabelText('진행 중 1개');
    await user.click(
      within(screen.getByRole('navigation', { name: '메인 탭' })).getByRole('tab', {
        name: '할 일',
      }),
    );

    const views = await screen.findByRole('radiogroup', { name: '보드 칸' });
    const doingTab = within(views).getByRole('radio', { name: '진행 중 1' });
    expect(doingTab).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('region', { name: '진행 중 1개' })).toHaveClass('is-current');
    expect(screen.getByRole('region', { name: '할 일 1개' })).not.toHaveClass('is-current');

    await user.click(within(views).getByRole('radio', { name: '할 일 1' }));
    expect(screen.getByRole('region', { name: '할 일 1개' })).toHaveClass('is-current');
    expect(screen.getByRole('region', { name: '진행 중 1개' })).not.toHaveClass('is-current');
  });

  it('narrows the board to one category', async () => {
    const user = userEvent.setup();
    render(<App />);
    const cats = await screen.findByRole('region', { name: '분류별 현황' });
    await user.click(within(cats).getByLabelText(/^기타:/));

    expect(await screen.findByRole('heading', { name: '할 일' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: '기타' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByText('카카오 알림')).toBeInTheDocument();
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

  it('lets me pick light, dark, or follow the phone, and remembers it', async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByLabelText('진행 중 1개');
    await user.click(screen.getByRole('button', { name: '화면 테마' }));
    const menu = screen.getByRole('radiogroup', { name: '화면 테마' });
    expect(within(menu).getByRole('radio', { name: /자동/ })).toBeChecked();

    await user.click(within(menu).getByRole('radio', { name: /다크/ }));
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(localStorage.getItem('hq-theme')).toBe('dark');
    await waitFor(() => expect(screen.queryByRole('radiogroup', { name: '화면 테마' })).toBeNull());

    await user.click(screen.getByRole('button', { name: '화면 테마' }));
    await user.click(screen.getByRole('radio', { name: /라이트/ }));
    expect(document.documentElement.dataset.theme).toBe('light');
    localStorage.clear();
  });

  it('when loading fails, also offers to sign in again (in case the login ran out)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('{}', { status: 502 })),
    );
    render(<App />);
    expect(await screen.findByText(/불러오지 못했어요/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'GitHub로 다시 로그인' })).toHaveAttribute(
      'href',
      '/auth/login',
    );
  });

  it('reloads by itself when the phone gets its connection back', async () => {
    let online = false;
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        if (!online) throw new TypeError('Failed to fetch');
        return new Response(JSON.stringify(overview), { status: 200 });
      }),
    );
    render(<App />);
    expect(await screen.findByText(/불러오지 못했어요/)).toBeInTheDocument();

    online = true;
    act(() => {
      window.dispatchEvent(new Event('online'));
    });
    expect(await screen.findByLabelText('진행 중 1개')).toBeInTheDocument();
  });
});
