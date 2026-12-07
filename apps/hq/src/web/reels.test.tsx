// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { LazyMotion, domAnimation } from 'motion/react';
import type { ReactNode } from 'react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Reel } from '../shared/reels.ts';
import { ReelsView } from './reels.tsx';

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
  cleanup();
  vi.restoreAllMocks();
});

const show = (ui: ReactNode) => render(<LazyMotion features={domAnimation}>{ui}</LazyMotion>);

describe('ReelsView', () => {
  it('shows today’s reels first with format and length', () => {
    show(
      <ReelsView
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

  it('opens a reel with a player, a download link and caption copy', async () => {
    const writeText = vi.fn(async () => {});
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    show(<ReelsView reels={[reel()]} now={now} />);
    await userEvent.click(screen.getByRole('button', { name: /출근길 지하철 백팩/ }));
    const save = await screen.findByRole('link', { name: /저장/ });
    expect(save.getAttribute('href')).toBe(reel().video);
    expect(document.querySelector('video')?.getAttribute('src')).toBe(reel().video);
    await userEvent.click(screen.getByRole('button', { name: /캡션 복사/ }));
    expect(writeText).toHaveBeenCalledWith(reel().caption);
    await waitFor(() => expect(screen.getByText(/복사했어요/)).toBeTruthy());
  });

  it('says so when there is nothing yet', () => {
    show(<ReelsView reels={[]} now={now} />);
    expect(screen.getByText(/아직 만든 릴스가 없어요/)).toBeTruthy();
  });
});
