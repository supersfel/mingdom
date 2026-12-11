// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { LazyMotion, domAnimation } from 'motion/react';
import type { ReactNode } from 'react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Reel } from '../shared/reels.ts';
import type { ChannelOps } from '../shared/reels-ops.ts';
import { ChannelOpsCard, ReelsView } from './reels.tsx';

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
