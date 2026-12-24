// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { LazyMotion, domAnimation } from 'motion/react';
import type { ReactNode } from 'react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Reel } from '../shared/reels.ts';
import type { ChannelOps } from '../shared/reels-ops.ts';
import { ChannelOpsCard, ReelsProject, ReelsView } from './reels.tsx';

const reel = (over: Partial<Reel> = {}): Reel => ({
  tag: 'reels/20261207-0930-card',
  title: '출근길 지하철 백팩, 앞으로 메야 할까',
  format: 'card',
  seconds: 27.5,
  caption: '출근길 지하철 백팩\n\n#논쟁',
  credits: ['사진: Kim · CC BY'],
  createdAt: '2026-12-07T00:30:00Z',
  video: 'https://github.com/o/r/releases/download/reels/a/reel.mp4',
  thumb: 'https://github.com/o/r/releases/download/reels/a/thumb.jpg',
  page: 'https://github.com/o/r/releases/tag/reels/a',
  sizeMb: 9,
  ...over,
});

const now = new Date('2026-12-07T05:00:00Z');

afterEach(() => {
  localStorage.clear();
  cleanup();
  vi.restoreAllMocks();
});

const show = (ui: ReactNode) => render(<LazyMotion features={domAnimation}>{ui}</LazyMotion>);

describe('ReelsView', () => {
  it('shows today’s reels first with format and length', () => {
    show(
      <ReelsView
        requests={[]}
        onRequest={async () => {}}
        reels={[
          reel(),
          reel({ tag: 'reels/old', title: '지난 릴스', createdAt: '2026-12-01T00:00:00Z' }),
        ]}
        now={now}
      />,
    );
    expect(screen.getByText('출근길 지하철 백팩, 앞으로 메야 할까')).toBeTruthy();
    expect(screen.getByText('이슈 정리 · 28초')).toBeTruthy();
    expect(screen.queryByText('지난 릴스')).toBeNull();
  });

  it('shows older reels in 보관함', async () => {
    show(
      <ReelsView
        requests={[]}
        onRequest={async () => {}}
        reels={[
          reel(),
          reel({ tag: 'reels/old', title: '지난 릴스', createdAt: '2026-12-01T00:00:00Z' }),
        ]}
        now={now}
      />,
    );
    await userEvent.click(screen.getByRole('radio', { name: /보관함/ }));
    expect(screen.getByText('지난 릴스')).toBeTruthy();
  });

  it('opens a reel with a player, a download link and one button per app (#319)', async () => {
    const writeText = vi.fn(async () => {});
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    show(<ReelsView requests={[]} onRequest={async () => {}} reels={[reel()]} now={now} />);
    await userEvent.click(screen.getByRole('button', { name: /출근길 지하철 백팩/ }));
    const save = await screen.findByRole('link', { name: /저장/ });
    expect(save.getAttribute('href')).toBe(reel().video);
    expect(document.querySelector('video')?.getAttribute('src')).toBe(reel().video);
    for (const name of ['유튜브', '인스타', '틱톡'])
      expect(screen.getByRole('button', { name: new RegExp(name) })).toBeTruthy();
    // No file sharing here (like a PC): copies the YouTube title and saves the video instead.
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    await userEvent.click(screen.getByRole('button', { name: /유튜브/ }));
    expect(writeText).toHaveBeenCalledWith(`${reel().title} #shorts`);
    expect(click).toHaveBeenCalled();
    await waitFor(() => expect(screen.getByText(/문구를 복사하고 영상을 저장했어요/)).toBeTruthy());
    // #338: remembers it, on the button and on the list card.
    expect(screen.getByRole('button', { name: /유튜브 ✓/ })).toBeTruthy();
    expect(screen.getByText('유튜브 ✓', { selector: '.reel-chip' })).toBeTruthy();
  });

  it('does not offer to post a reel already uploaded to YouTube again (#605)', async () => {
    const uploaded = reel({ youtube: 'vGQhlnDNbTM' });
    show(<ReelsView requests={[]} onRequest={async () => {}} reels={[uploaded]} now={now} />);
    // The list card says it is on YouTube without any tap on this phone.
    expect(screen.getByText('유튜브 ✓', { selector: '.reel-chip' })).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: /출근길 지하철 백팩/ }));
    const watch = await screen.findByRole('link', { name: /유튜브 ✓/ });
    expect(watch.getAttribute('href')).toBe('https://www.youtube.com/shorts/vGQhlnDNbTM');
    expect(watch.getAttribute('target')).toBe('_blank');
    expect(screen.queryByRole('button', { name: /유튜브/ })).toBeNull();
    for (const name of ['인스타', '틱톡'])
      expect(screen.getByRole('button', { name: new RegExp(name) })).toBeTruthy();
  });

  it('shows recorded views on the card (#321)', () => {
    show(
      <ReelsView
        requests={[]}
        onRequest={async () => {}}
        reels={[reel({ stats: { youtube: 12000, tiktok: 800, at: '2026-12-09' } })]}
        now={now}
      />,
    );
    expect(screen.getByText('조회 1.3만')).toBeTruthy();
  });

  it('says so when there is nothing yet', () => {
    show(<ReelsView requests={[]} onRequest={async () => {}} reels={[]} now={now} />);
    expect(screen.getByText(/아직 만든 릴스가 없어요/)).toBeTruthy();
  });

  it('asks for a new reel: topic optional, format "알아서" by default', async () => {
    const onRequest = vi.fn(async () => {});
    show(<ReelsView reels={[reel()]} requests={[]} onRequest={onRequest} now={now} />);
    await userEvent.click(screen.getByRole('button', { name: /새로 만들어 줘/ }));
    await userEvent.type(await screen.findByRole('textbox', { name: '주제' }), '탕수육 부먹 찍먹');
    await userEvent.click(screen.getByRole('button', { name: '만들어 줘' }));
    expect(onRequest).toHaveBeenCalledWith({ topic: '탕수육 부먹 찍먹', format: 'auto' });
  });

  it('keeps the sheet open and says so when sending fails', async () => {
    const onRequest = vi.fn(async () => {
      throw new Error('500');
    });
    show(<ReelsView reels={[]} requests={[]} onRequest={onRequest} now={now} />);
    await userEvent.click(screen.getByRole('button', { name: /새로 만들어 줘/ }));
    await userEvent.click(await screen.findByRole('button', { name: '만들어 줘' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/못 보냈어요/);
    expect(screen.getByRole('textbox', { name: '주제' })).toBeTruthy();
  });

  it('shows requests waiting or being made', () => {
    show(
      <ReelsView
        reels={[]}
        requests={[
          {
            number: 300,
            topic: '탕수육 부먹 찍먹',
            format: 'auto',
            createdAt: '2026-12-07T04:00:00Z',
            making: true,
          },
          {
            number: 301,
            topic: '',
            format: 'top3',
            createdAt: '2026-12-07T04:10:00Z',
            making: false,
          },
        ]}
        onRequest={async () => {}}
        now={now}
      />,
    );
    expect(screen.getByText('탕수육 부먹 찍먹')).toBeTruthy();
    expect(screen.getByText('만드는 중')).toBeTruthy();
    expect(screen.getByText('오늘 화제에서 골라요')).toBeTruthy();
    expect(screen.getByText('대기 중')).toBeTruthy();
  });
});

describe('ChannelOpsCard (#423)', () => {
  const ops: ChannelOps = {
    updatedAt: '2026-12-11',
    subs: 1234,
    views90: 250_000,
    watchHours365: 300,
    subsPerDay: 2.5,
    viewsPerDay: 9000,
    gates: [
      { label: '팬 후원·쇼핑', subs: 1, views: 0.08, hours: 0.1, met: false, etaDays: 40 },
      { label: '광고 수익', subs: 1, views: 0.025, hours: 0.075, met: false, etaDays: null },
    ],
    findings: ['썰이 이슈 정리보다 조회 2.1배예요. 비중을 늘려요.'],
    perDay: 1,
    formats: [
      { format: 'story', share: 0.5 },
      { format: 'card', share: 0.35 },
      { format: 'top3', share: 0.15 },
    ],
    experiments: ['훅을 질문형으로'],
    last: { date: '2026-12-11', decision: '썰 비중 50%', why: '데이터 0' },
    videos: [],
    log: [],
  };

  it('shows subscribers, monetization progress, the strategy and the latest decision', () => {
    show(<ChannelOpsCard ops={ops} />);
    expect(screen.getByText('1,234')).toBeTruthy();
    expect(screen.getByText('25만')).toBeTruthy();
    expect(screen.getByText('약 40일 뒤')).toBeTruthy();
    expect(screen.getByText('지금 속도로는 아직 멀어요')).toBeTruthy();
    expect(screen.getByRole('progressbar', { name: '광고 수익 쇼츠 조회 3%' })).toBeTruthy();
    expect(screen.getByText(/하루 1개 · 썰 50% · 이슈 정리 35% · TOP3 15%/)).toBeTruthy();
    expect(screen.getByText(/썰 비중 50%/)).toBeTruthy();
    expect(screen.getByText(/2\.1배/)).toBeTruthy();
    expect(screen.getByRole('link', { name: /운영 일지/ }).getAttribute('href')).toContain(
      '/issues/424',
    );
  });

  it('folds to one line on the cover screen and opens on tap', async () => {
    show(<ChannelOpsCard ops={ops} folded />);
    expect(screen.queryByRole('progressbar')).toBeNull();
    await userEvent.click(
      screen.getByRole('button', { name: /광고 수익까지 지금 속도로는 아직 멀어요/ }),
    );
    expect(screen.getAllByRole('progressbar')).toHaveLength(4);
  });

  it('is shown above the reels when the channel numbers arrived', () => {
    show(
      <ReelsView requests={[]} onRequest={async () => {}} reels={[reel()]} now={now} ops={ops} />,
    );
    expect(screen.getByRole('region', { name: '채널 현황' })).toBeTruthy();
  });
});

describe('ReelsProject report (#321)', () => {
  const at = new Date('2026-12-11T04:30:00Z'); // 13:30 KST
  const base: ChannelOps = {
    updatedAt: '2026-12-11',
    subs: 0,
    views90: 582,
    watchHours365: 0,
    subsPerDay: 0,
    viewsPerDay: 291,
    gates: [],
    findings: [],
    perDay: 3,
    formats: [{ format: 'story', share: 0.45 }],
    experiments: [],
    last: { date: '2026-12-11', decision: '하루 3개로', why: '너무 느림' },
    videos: [
      {
        id: '1f5Plv8-VAw',
        tag: 'reels/20261211-0811-card',
        title: '생굴 먹고 탈 났는데',
        format: 'card',
        publishedAt: '2026-12-10',
        views: 580,
        likes: 2,
        comments: 1,
        avgViewPct: 0,
      },
    ],
    log: [
      { date: '2026-12-11', decision: '하루 3개로', why: '너무 느림' },
      { date: '2026-12-11', decision: '하루 1개, 썰 중심', why: '데이터 0' },
    ],
  };
  const props = {
    reels: [
      reel({
        tag: 'reels/20261211-0811-card',
        title: '생굴 먹고 탈 났는데',
        createdAt: '2026-12-10T23:11:10Z',
      }),
    ],
    requests: [],
    onRequest: vi.fn(async () => {}),
    now: at,
    ops: base,
    alerts: [
      { kind: 'ask' as const, text: '유튜브 댓글 권한 허용', url: 'https://github.com/x/325' },
    ],
  };

  it('opens on the report: next video time, today’s runs, what is stuck', () => {
    show(<ReelsProject {...props} />);
    expect(screen.getByRole('tab', { name: '현황' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText('오늘 오후 7시쯤')).toBeTruthy();
    expect(screen.getByText('오늘 1/3개 올렸어요')).toBeTruthy();
    expect(screen.getByText('안 만들었어요')).toBeTruthy();
    expect(screen.getByText('유튜브 댓글 권한 허용')).toBeTruthy();
  });

  it('shows live reactions and each video, linked to YouTube', () => {
    show(<ReelsProject {...props} />);
    expect(screen.getByText('조회 1,000회당 댓글 1.7개', { exact: false })).toBeTruthy();
    // #607: the vote comment is already posted on upload; the advice is about the question.
    expect(screen.getByText(/투표 질문을 더 갈리게/)).toBeTruthy();
    expect(screen.queryByText(/댓글을 먼저 달아요/)).toBeNull();
    const link = screen.getByRole('link', { name: /생굴 먹고 탈 났는데 유튜브에서 보기/ });
    expect(link.getAttribute('href')).toBe('https://www.youtube.com/shorts/1f5Plv8-VAw');
    expect(screen.getByText('하루 1개, 썰 중심')).toBeTruthy();
  });

  it('switches to the videos and requests tabs', async () => {
    show(<ReelsProject {...props} />);
    await userEvent.click(screen.getByRole('tab', { name: '영상' }));
    expect(screen.getByRole('button', { name: '생굴 먹고 탈 났는데' })).toBeTruthy();
    expect(screen.queryByText('오늘 오후 7시쯤')).toBeNull();
    await userEvent.click(screen.getByRole('tab', { name: '요청' }));
    expect(screen.getByRole('button', { name: /새로 만들어 줘/ })).toBeTruthy();
  });

  describe('order of the cards (#761)', () => {
    const labels = (root: Element | null | undefined) =>
      [...(root?.querySelectorAll('section[aria-label]') ?? [])].map((el) =>
        el.getAttribute('aria-label'),
      );

    it('cover: one column, reactions before the long video list', () => {
      const { container } = show(<ReelsProject {...props} />);
      expect(container.querySelectorAll('.rr__col')).toHaveLength(0);
      const order = labels(container.querySelector('.rr'));
      expect(order.slice(0, 3)).toEqual(['오늘 올리는 영상', '막힌 것', '반응']);
      expect(order.slice(-3)).toEqual(['영상별 성과', '운영 결정', '연결된 곳']);
    });

    it('unfolded: two separate columns, so the video list never stretches the left one', () => {
      vi.stubGlobal('matchMedia', () => ({
        matches: true,
        addEventListener: () => {},
        removeEventListener: () => {},
      }));
      try {
        const { container } = show(<ReelsProject {...props} />);
        const [left, right, ...rest] = container.querySelectorAll('.rr > .rr__col');
        expect(rest).toHaveLength(0);
        expect(labels(left).slice(0, 2)).toEqual(['오늘 올리는 영상', '막힌 것']);
        expect(labels(left).slice(-2)).toEqual(['운영 결정', '연결된 곳']);
        expect(labels(right)).toEqual(['반응', '영상별 성과']);
      } finally {
        vi.unstubAllGlobals();
      }
    });
  });

  it('still says when the next video comes before the first daily report', () => {
    show(<ReelsProject {...props} ops={null} alerts={[]} />);
    // Without a plan, 1 a day: today's one is up, so tomorrow morning.
    expect(screen.getByText('내일 오전 8시쯤')).toBeTruthy();
    expect(screen.getByText(/유튜브에 올린 영상이 생기면/)).toBeTruthy();
  });
});
