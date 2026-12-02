import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { BakeTimer } from './BakeTimer.tsx';

afterEach(cleanup);

describe('BakeTimer', () => {
  it('shows the seconds and that now is the perfect moment', () => {
    render(<BakeTimer elapsedMs={9_200} bonusMs={0} />);
    const timer = screen.getByRole('timer', { name: '굽기 타이머' });
    expect(within(timer).getByText('9초')).toBeInTheDocument();
    expect(within(timer).getByText('지금 열면 딱 좋아요!')).toBeInTheDocument();
    expect(timer).toHaveAttribute('data-zone', 'perfect');
  });

  it('marks the perfect window and moves the needle along the bar', () => {
    const { container } = render(<BakeTimer elapsedMs={4_500} bonusMs={0} />);
    const zone = container.querySelector<HTMLElement>('.timer__perfect');
    const needle = container.querySelector<HTMLElement>('.timer__needle');
    expect(zone?.style.left).toBe('33.33%');
    expect(zone?.style.width).toBe('33.33%');
    expect(needle?.style.left).toBe('25%');
    expect(screen.getByText('딱 좋음까지 2초')).toBeInTheDocument();
  });

  it('warns once it starts to burn', () => {
    render(<BakeTimer elapsedMs={20_000} bonusMs={0} />);
    expect(screen.getByRole('timer')).toHaveAttribute('data-zone', 'burnt');
    expect(screen.getByText('타고 있어요! 얼른 열어요')).toBeInTheDocument();
  });
});
