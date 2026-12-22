// @vitest-environment jsdom
import { useLayoutEffect } from 'react';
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

afterEach(async () => {
  cleanup();
  // A sheet that closes on unmount calls history.back(), which jsdom runs as a later task;
  // let it land here, or it lands in the next test and undoes that test's starting #hash (#455).
  await new Promise((resolve) => setTimeout(resolve, 0));
  window.history.replaceState(null, '', '/');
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

  it('puts what only I can do at the top of home (#325)', async () => {
    const asking = {
      ...overview,
      issues: [
        ...overview.issues,
        {
          ...overview.issues[1]!,
          number: 325,
          title: '사용자에게 물어볼 것 모음',
          labels: [{ name: 'needs:user', color: 'D93F0B' }],
          asks: ['예약 작업 권한 모드 변경', '유튜브 계정 만들기'],
        },
      ],
    };
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify(asking), { status: 200 })),
    );
    const user = userEvent.setup();
    render(<App />);
    const box = await screen.findByRole('region', { name: '확인해 주세요' });
    expect(within(box).getByText('예약 작업 권한 모드 변경')).toBeInTheDocument();
    expect(within(box).getByText('유튜브 계정 만들기')).toBeInTheDocument();
    await user.click(within(box).getByRole('button', { name: /예약 작업 권한 모드 변경/ }));
    expect(await screen.findByRole('dialog')).toHaveTextContent('사용자에게 물어볼 것 모음');
  });

  it('says on home which tasks are blocked, not just how many (#678)', async () => {
    const stuck = {
      ...overview,
      stats: { ...overview.stats, blocked: 1 },
      issues: [
        ...overview.issues,
        { ...overview.issues[1]!, number: 58, title: '게임 시작 광고', blocked: true },
        // A finished task that still carries the label is not stuck.
        { ...overview.issues[1]!, number: 59, title: '끝난 막힘', blocked: true, status: 'done' },
      ],
    } satisfies Overview;
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify(stuck), { status: 200 })),
    );
    const user = userEvent.setup();
    render(<App />);
    const box = await screen.findByRole('region', { name: '막힌 일' });
    expect(within(box).getByText('게임 시작 광고')).toBeInTheDocument();
    expect(within(box).queryByText('끝난 막힘')).toBeNull();
    await user.click(within(box).getByRole('button', { name: /게임 시작 광고/ }));
    expect(await screen.findByRole('dialog')).toHaveTextContent('게임 시작 광고');
  });

  it('shows no blocked box when nothing is blocked', async () => {
    render(<App />);
    await screen.findByRole('region', { name: '내 앱' });
    expect(screen.queryByRole('region', { name: '막힌 일' })).toBeNull();
  });

  it('shows no ask box when nothing is waiting on me', async () => {
    render(<App />);
    await screen.findByRole('region', { name: '내 앱' });
    expect(screen.queryByRole('region', { name: '확인해 주세요' })).toBeNull();
  });

  it('shows PR titles in plain words with a small tag', async () => {
    window.history.replaceState(null, '', '/#pulls');
    render(<App />);
    expect(await screen.findByText('대시보드')).toBeInTheDocument();
    expect(screen.getByText('기능 · 대시보드')).toBeInTheDocument();
    expect(screen.queryByText('feat(hq): 대시보드')).toBeNull();
  });

  it('hides a zero side of the PR diff instead of showing −0', async () => {
    const pr = overview.pullRequests[0]!;
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              ...overview,
              pullRequests: [
                { ...pr, number: 9, additions: 28, deletions: 0 },
                { ...pr, number: 10, title: 'chore: 빈 PR', additions: 0, deletions: 0 },
              ],
            }),
            { status: 200 },
          ),
      ),
    );
    window.history.replaceState(null, '', '/#pulls');
    const { container } = render(<App />);
    expect(await screen.findByText('+28')).toBeInTheDocument();
    expect(screen.queryByText('−0')).toBeNull();
    expect(screen.queryByText('+0')).toBeNull();
    expect(container.querySelectorAll('.diff')).toHaveLength(1);
  });

  it('opens my apps straight from the home tab', async () => {
    render(<App />);
    const apps = await screen.findByRole('region', { name: '내 앱' });
    const link = within(apps).getByRole('link', { name: '붕어빵 가게 열기' });
    expect(link).toHaveAttribute('href', 'https://bungeoppang.example.dev');
    expect(link).toHaveAttribute('rel', expect.stringContaining('noopener'));
    expect(within(apps).queryByRole('link', { name: /관리 대시보드/ })).toBeNull();
  });

  it('opens 릴스 and 여행 straight from 내 앱 on home', async () => {
    const user = userEvent.setup();
    render(<App />);
    const apps = await screen.findByRole('region', { name: '내 앱' });
    await user.click(within(apps).getByRole('button', { name: '릴스 열기' }));
    expect(await screen.findByRole('heading', { name: '릴스' })).toBeInTheDocument();
    expect(window.location.hash).toBe('#projects/reels');
    expect(screen.getByRole('tab', { name: '프로젝트' })).toHaveAttribute('aria-selected', 'true');
  });

  it('opens an app inside mingdom instead of a browser tab', async () => {
    const user = userEvent.setup();
    render(<App />);
    const apps = await screen.findByRole('region', { name: '내 앱' });
    await user.click(within(apps).getByRole('link', { name: '붕어빵 가게 열기' }));
    const view = screen.getByRole('dialog', { name: '붕어빵 가게' });
    expect(view.querySelector('iframe')).toHaveAttribute('src', 'https://bungeoppang.example.dev');
    await user.click(screen.getByRole('button', { name: 'mingdom으로 돌아가기' }));
    expect(screen.queryByRole('dialog', { name: '붕어빵 가게' })).toBeNull();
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

  it('keeps trips inside the projects tab, not as a tab of their own', async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByLabelText('진행 중 1개');
    const nav = screen.getByRole('navigation', { name: '메인 탭' });
    expect(within(nav).queryByRole('tab', { name: '여행' })).not.toBeInTheDocument();

    await user.click(within(nav).getByRole('tab', { name: '프로젝트' }));
    await user.click(await screen.findByRole('button', { name: '여행 열기' }));
    expect(await screen.findByRole('heading', { name: '여행' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '나고야 열기' })).toBeInTheDocument();
    expect(screen.queryByText(/엄마/)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '프로젝트로 돌아가기' }));
    expect(await screen.findByRole('button', { name: '여행 열기' })).toBeInTheDocument();
  });

  it('shows packing on the trip card and opens that trip straight away (#349)', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-09T12:00:00+09:00'));
    try {
      const user = userEvent.setup();
      vi.stubGlobal(
        'fetch',
        vi.fn(async (url: string) =>
          url === '/api/trips/nagoya-2027'
            ? new Response(JSON.stringify({ entries: [], course: { packed: ['pack:passport'] } }))
            : url === '/api/reels'
              ? new Response(JSON.stringify({ reels: [], requests: [] }))
              : new Response(JSON.stringify(overview), { status: 200 }),
        ),
      );
      render(<App />);
      await screen.findByLabelText('진행 중 1개');
      await user.click(
        within(screen.getByRole('navigation', { name: '메인 탭' })).getByRole('tab', {
          name: '프로젝트',
        }),
      );
      const card = await screen.findByRole('button', { name: '여행 일정 보기' });
      expect(await within(card).findByText(/준비물 1\/12/)).toBeInTheDocument();
      await user.click(card);
      expect(await screen.findByRole('heading', { name: '나고야' })).toBeInTheDocument();
      expect(window.location.hash).toMatch(/^#projects\/travel\/nagoya-2027\//);
    } finally {
      vi.useRealTimers();
    }
  });

  it('keeps reels inside the projects tab too: the bottom bar stays 홈·할 일·PR·프로젝트', async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByLabelText('진행 중 1개');
    const nav = screen.getByRole('navigation', { name: '메인 탭' });
    expect(
      within(nav)
        .getAllByRole('tab')
        .map((t) => t.textContent),
    ).toEqual(['홈', '할 일', 'PR', '프로젝트']);

    await user.click(within(nav).getByRole('tab', { name: '프로젝트' }));
    await user.click(await screen.findByRole('button', { name: '릴스 열기' }));
    expect(await screen.findByRole('heading', { name: '릴스' })).toBeInTheDocument();
    expect(window.location.hash).toBe('#projects/reels');
    await user.click(screen.getByRole('button', { name: '프로젝트로 돌아가기' }));
    expect(await screen.findByRole('button', { name: '릴스 열기' })).toBeInTheDocument();
    expect(window.location.hash).toBe('#projects');
  });

  it('puts every app at the top of 프로젝트, with what is happening now below (#280)', async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) =>
        url === '/api/reels'
          ? new Response(
              JSON.stringify({
                reels: [],
                requests: [
                  { number: 9, topic: '축의금', format: 'auto', createdAt: '', making: true },
                ],
                ops: { perDay: 3 },
              }),
            )
          : new Response(JSON.stringify(overview), { status: 200 }),
      ),
    );
    render(<App />);
    await screen.findByLabelText('진행 중 1개');
    await user.click(
      within(screen.getByRole('navigation', { name: '메인 탭' })).getByRole('tab', {
        name: '프로젝트',
      }),
    );
    const apps = await screen.findByRole('region', { name: '모든 앱' });
    expect(within(apps).getByRole('button', { name: '릴스 열기' })).toBeInTheDocument();
    expect(within(apps).getByRole('button', { name: '여행 열기' })).toBeInTheDocument();
    const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(headings[0]).toBe('모든 앱');
    expect(await screen.findByText('요청 1개 만드는 중')).toBeInTheDocument();
    // The day's real plan, not a fixed "one every morning" (#646).
    expect(screen.getByText('/ 하루 3개')).toBeInTheDocument();
  });

  it('opens 릴스 straight from a notification link (#projects/reels)', async () => {
    window.history.replaceState(null, '', '/#projects/reels');
    render(<App />);
    expect(await screen.findByRole('heading', { name: '릴스' })).toBeInTheDocument();
    window.history.replaceState(null, '', '/');
  });

  it('follows a notification tapped while the app is already open (only the #part changes)', async () => {
    render(<App />);
    await screen.findByRole('region', { name: '내 앱' });
    act(() => {
      window.history.replaceState(null, '', '/#projects/reels');
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
    expect(await screen.findByRole('heading', { name: '릴스' })).toBeInTheDocument();
    act(() => {
      window.history.replaceState(null, '', '/#projects/travel');
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
    // Wait for the trips screen itself: the reels screen has a "프로젝트로 돌아가기" button too,
    // so waiting for that passed at once while the lazy trips chunk was still loading (#714).
    expect(await screen.findByRole('heading', { name: '여행' })).toBeInTheDocument();
    // Tests run with animations skipped (test-setup), so the old screen leaves at once instead
    // of after an exit animation a slow CI machine can stretch past waitFor's deadline (#455).
    await waitFor(() => expect(screen.queryByRole('heading', { name: '릴스' })).toBeNull());
  });

  // The #part changes after the screen is shown but before it is painted (#723). Listening used to start
  // after painting; layout effects run in that gap, so this fails every time instead of once in a while on CI.
  it.each([
    { from: '/', to: '/#tasks', tab: '할 일' },
    { from: '/#projects', to: '/#projects/travel', tab: '프로젝트', heading: '여행' },
    { from: '/#projects/reels', to: '/#projects/travel', tab: '프로젝트', heading: '여행' },
  ])('does not miss $to tapped right as $from appears', async ({ from, to, tab, heading }) => {
    function TapInTheGap() {
      useLayoutEffect(() => {
        window.history.replaceState(null, '', to);
        window.dispatchEvent(new HashChangeEvent('hashchange'));
      }, []);
      return null;
    }
    window.history.replaceState(null, '', from);
    render(
      <>
        <App />
        <TapInTheGap />
      </>,
    );
    expect(await screen.findByRole('tab', { name: tab, selected: true })).toBeInTheDocument();
    if (heading) expect(await screen.findByRole('heading', { name: heading })).toBeInTheDocument();
  });

  it('shows the last overview kept on this phone when offline, and drops it on logout (#386)', async () => {
    localStorage.clear();
    render(<App />);
    expect(await screen.findByLabelText('진행 중 1개')).toBeInTheDocument();
    cleanup();

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('Failed to fetch');
      }),
    );
    render(<App />);
    expect(await screen.findByLabelText('진행 중 1개')).toBeInTheDocument();
    cleanup();

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('{}', { status: 401 })),
    );
    render(<App />);
    await screen.findByText('GitHub로 로그인');
    expect(localStorage.getItem('mingdom.hq.overview')).toBeNull();
  });

  it('opens the trip screen without waiting for GitHub, even when it is down (#373)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) =>
        String(url).includes('/api/overview')
          ? new Response('down', { status: 502 })
          : new Response(JSON.stringify({ entries: [], course: {} }), { status: 200 }),
      ),
    );
    window.history.replaceState(null, '', '/#projects/travel');
    render(<App />);
    expect(await screen.findByRole('button', { name: '프로젝트로 돌아가기' })).toBeInTheDocument();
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

  it('does not repeat in 최근 활동 what 지금 하는 일 already shows (#726)', async () => {
    render(<App />);
    const recent = await screen.findByRole('region', { name: '최근 활동' });
    expect(within(recent).getByText('카카오 알림')).toBeInTheDocument();
    expect(within(recent).queryByText('관리 대시보드 만들기')).toBeNull();
  });

  it('writes issue titles in plain words on home, with the area next to them (#726)', async () => {
    const [doing, todo] = overview.issues;
    const body = {
      ...overview,
      issues: [
        doing,
        { ...todo, title: 'fix(hq): 알림 고치기', category: 'app:hq' },
        { ...todo, number: 9, title: 'feat(hq): 광고 넣기', blocked: true },
      ],
    };
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify(body), { status: 200 })),
    );
    render(<App />);
    const recent = await screen.findByRole('region', { name: '최근 활동' });
    expect(within(recent).getByText('알림 고치기')).toBeInTheDocument();
    expect(within(recent).getByText(/^이슈 #7 · 관리 대시보드 · /)).toBeInTheDocument();
    const stuck = screen.getByRole('region', { name: '막힌 일' });
    expect(within(stuck).getByText('광고 넣기')).toBeInTheDocument();
  });

  it('lists tickets one per row (no wall of text), switching between in progress, todo and done', async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByLabelText('진행 중 1개');
    await user.click(
      within(screen.getByRole('navigation', { name: '메인 탭' })).getByRole('tab', {
        name: '할 일',
      }),
    );

    const views = await screen.findByRole('radiogroup', { name: '상태' });
    expect(within(views).getByRole('radio', { name: '진행 중 1' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    const doing = screen.getByRole('list', { name: '진행 중' });
    expect(within(doing).getByRole('button', { name: /관리 대시보드 만들기/ })).toBeInTheDocument();
    expect(within(doing).queryByText('폰에서 보는 현황판을 만든다')).toBeNull();

    await user.click(within(views).getByRole('radio', { name: '할 일 1' }));
    const todo = await screen.findByRole('list', { name: '할 일' });
    expect(within(todo).getByRole('button', { name: /카카오 알림/ })).toBeInTheDocument();
  });

  it('on a folded phone, opens a ticket in a bottom sheet with its description and GitHub link', async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByLabelText('진행 중 1개');
    await user.click(
      within(screen.getByRole('navigation', { name: '메인 탭' })).getByRole('tab', {
        name: '할 일',
      }),
    );
    expect(screen.queryByRole('dialog')).toBeNull();
    await user.click(await screen.findByRole('button', { name: /관리 대시보드 만들기/ }));

    const sheet = await screen.findByRole('dialog', { name: '관리 대시보드 만들기' });
    expect(within(sheet).getByText('폰에서 보는 현황판을 만든다')).toBeInTheDocument();
    expect(within(sheet).getByText('#6')).toBeInTheDocument();
    expect(within(sheet).getByRole('link', { name: 'GitHub에서 자세히 보기' })).toHaveAttribute(
      'href',
      'https://github.com/supersfel/mingdom/issues/6',
    );

    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('unfolded, shows the picked ticket beside the list (right of the fold) instead of a sheet', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query.includes('min-width'),
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    const user = userEvent.setup();
    render(<App />);
    await screen.findByLabelText('진행 중 1개');
    await user.click(
      within(screen.getByRole('navigation', { name: '메인 탭' })).getByRole('tab', {
        name: '할 일',
      }),
    );

    const detail = await screen.findByRole('region', { name: '작업 상세' });
    expect(within(detail).getByText('폰에서 보는 현황판을 만든다')).toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: '할 일 1' }));
    await user.click(await screen.findByRole('button', { name: /카카오 알림/ }));
    expect(await within(detail).findByText('작업이 끝나면 카톡으로 알려준다')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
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
    expect(screen.getByText(/서버 응답 502/)).toBeInTheDocument();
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

    expect(screen.getByText(/연결 실패/)).toBeInTheDocument();
    online = true;
    act(() => {
      window.dispatchEvent(new Event('online'));
    });
    expect(await screen.findByLabelText('진행 중 1개')).toBeInTheDocument();
  });

  it('opens what is being worked on, right from home', async () => {
    const user = userEvent.setup();
    render(<App />);
    const now = await screen.findByRole('region', { name: '지금 하는 일' });
    await user.click(within(now).getByRole('button', { name: /관리 대시보드 만들기/ }));
    const sheet = await screen.findByRole('dialog', { name: '관리 대시보드 만들기' });
    expect(within(sheet).getByRole('link', { name: 'GitHub에서 자세히 보기' })).toBeInTheDocument();
  });

  it('orders statuses the way work flows: todo, in progress, done', async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByLabelText('진행 중 1개');
    const todoStat = screen.getByLabelText('할 일 2개');
    const doingStat = screen.getByLabelText('진행 중 1개');
    expect(
      todoStat.compareDocumentPosition(doingStat) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();

    await user.click(
      within(screen.getByRole('navigation', { name: '메인 탭' })).getByRole('tab', {
        name: '할 일',
      }),
    );
    const views = await screen.findByRole('radiogroup', { name: '상태' });
    expect(
      within(views)
        .getAllByRole('radio')
        .map((r) => r.textContent),
    ).toEqual(['할 일 1', '진행 중 1', '완료 0']);
  });

  // #640: the server lists the latest 100 closed issues; the count must be the real total.
  it('counts every finished task, not just the ones it lists', async () => {
    const base = overview.issues[1]!;
    const withMany: Overview = {
      ...overview,
      doneTotal: 278,
      issues: [
        ...overview.issues,
        { ...base, number: 30, title: '끝난 일', status: 'done', closedAt: '2026-12-02T09:00:00Z' },
      ],
    };
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify(withMany), { status: 200 })),
    );
    const user = userEvent.setup();
    render(<App />);
    await screen.findByLabelText('진행 중 1개');
    await user.click(
      within(screen.getByRole('navigation', { name: '메인 탭' })).getByRole('tab', {
        name: '할 일',
      }),
    );
    const views = await screen.findByRole('radiogroup', { name: '상태' });
    expect(
      within(views)
        .getAllByRole('radio')
        .map((r) => r.textContent),
    ).toEqual(['할 일 1', '진행 중 1', '완료 278']);
    expect(screen.getByText(/끝낸 일 278개/)).toBeInTheDocument();

    // One area: only the listed (latest) issues can be counted, so say so.
    await user.click(
      within(screen.getByRole('radiogroup', { name: '분류' })).getByRole('radio', {
        name: '기타',
      }),
    );
    expect(await screen.findByText(/최근 끝낸 일 1개/)).toBeInTheDocument();
  });

  // #642: with the server's per-area totals, one area shows its real done count too.
  it('counts every finished task of one area when the server counted them all', async () => {
    const base = overview.issues[1]!;
    const withMany: Overview = {
      ...overview,
      doneTotal: 278,
      categoryDone: { etc: 40 },
      issues: [
        ...overview.issues,
        { ...base, number: 30, title: '끝난 일', status: 'done', closedAt: '2026-12-02T09:00:00Z' },
      ],
    };
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify(withMany), { status: 200 })),
    );
    const user = userEvent.setup();
    render(<App />);
    await screen.findByLabelText('진행 중 1개');
    await user.click(
      within(screen.getByRole('navigation', { name: '메인 탭' })).getByRole('tab', {
        name: '할 일',
      }),
    );
    await user.click(
      within(await screen.findByRole('radiogroup', { name: '분류' })).getByRole('radio', {
        name: '기타',
      }),
    );
    expect(await screen.findByText(/· 끝낸 일 40개/)).toBeInTheDocument();
    expect(screen.queryByText(/최근 끝낸 일/)).not.toBeInTheDocument();
  });

  it('shows what was finished in the last day on home, labelled recent rather than today (#704)', async () => {
    const hourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const daysAgo = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString();
    const base = overview.issues[1]!;
    const withDone: Overview = {
      ...overview,
      // Same clock as the closedAt values above, so the test does not depend on today's date.
      fetchedAt: new Date().toISOString(),
      issues: [
        ...overview.issues,
        {
          ...base,
          number: 20,
          title: '알림 끄기',
          status: 'done',
          closedAt: hourAgo,
          updatedAt: hourAgo,
        },
        {
          ...base,
          number: 21,
          title: '오래된 일',
          status: 'done',
          closedAt: daysAgo,
          updatedAt: daysAgo,
        },
      ],
    };
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify(withDone), { status: 200 })),
    );
    const user = userEvent.setup();
    render(<App />);
    const today = await screen.findByRole('region', { name: '최근 끝낸 일' });
    expect(within(today).getByRole('button', { name: /알림 끄기/ })).toBeInTheDocument();
    expect(within(today).queryByText('오래된 일')).toBeNull();

    await user.click(within(today).getByRole('button', { name: /알림 끄기/ }));
    expect(await screen.findByRole('dialog', { name: '알림 끄기' })).toBeInTheDocument();
  });

  it('remembers the open tab in the address, so a refresh stays there', async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByLabelText('진행 중 1개');
    await user.click(
      within(screen.getByRole('navigation', { name: '메인 탭' })).getByRole('tab', { name: 'PR' }),
    );
    expect(window.location.hash).toBe('#pulls');
    cleanup();

    render(<App />); // the refresh
    const nav = await screen.findByRole('navigation', { name: '메인 탭' });
    expect(within(nav).getByRole('tab', { name: 'PR' })).toHaveAttribute('aria-selected', 'true');
  });

  it("closes the bottom sheet with the phone's back button instead of leaving the app", async () => {
    const user = userEvent.setup();
    render(<App />);
    const now = await screen.findByRole('region', { name: '지금 하는 일' });
    await user.click(within(now).getByRole('button', { name: /관리 대시보드 만들기/ }));
    await screen.findByRole('dialog');
    expect(window.history.state).toMatchObject({ sheet: true });

    act(() => {
      window.dispatchEvent(new PopStateEvent('popstate', { state: null }));
    });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('asks Claude about a ticket: copies "#number title" and opens the Claude app', async () => {
    const user = userEvent.setup(); // installs its own clipboard, so spy on it after
    const writeText = vi.spyOn(navigator.clipboard, 'writeText');
    render(<App />);
    const now = await screen.findByRole('region', { name: '지금 하는 일' });
    await user.click(within(now).getByRole('button', { name: /관리 대시보드 만들기/ }));
    const sheet = await screen.findByRole('dialog');

    const ask = within(sheet).getByRole('link', { name: 'Claude에게 물어보기' });
    expect(ask).toHaveAttribute('href', 'https://claude.ai/code');
    expect(ask).toHaveAttribute('rel', expect.stringContaining('noopener'));
    ask.addEventListener('click', (e) => e.preventDefault()); // jsdom cannot navigate
    await user.click(ask);
    expect(writeText).toHaveBeenCalledWith('#6 관리 대시보드 만들기 ');
    expect(await within(sheet).findByText(/복사했어요/)).toBeInTheDocument();
  });

  it('asks in my PC session once its address is saved', async () => {
    const user = userEvent.setup();
    render(<App />);
    const now = await screen.findByRole('region', { name: '지금 하는 일' });
    await user.click(within(now).getByRole('button', { name: /관리 대시보드 만들기/ }));
    const sheet = await screen.findByRole('dialog');
    await user.click(within(sheet).getByRole('button', { name: /PC 세션 주소/ }));
    const field = within(sheet).getByRole('textbox', { name: 'Claude 세션 주소' });
    await user.type(field, 'https://evil.example/x');
    await user.click(within(sheet).getByRole('button', { name: '저장' }));
    expect(within(sheet).getByRole('alert')).toHaveTextContent('claude.ai');
    await user.clear(field);
    await user.type(field, 'https://claude.ai/code/session_abc');
    await user.click(within(sheet).getByRole('button', { name: '저장' }));
    expect(within(sheet).getByRole('link', { name: 'Claude에게 물어보기' })).toHaveAttribute(
      'href',
      'https://claude.ai/code/session_abc',
    );
    expect(localStorage.getItem('hq-claude-session')).toBe('https://claude.ai/code/session_abc');
    localStorage.clear();
  });
});
