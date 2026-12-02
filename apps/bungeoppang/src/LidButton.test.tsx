import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LidButton } from './LidButton.tsx';

afterEach(cleanup);

describe('LidButton', () => {
  it('closes the lid when open, and hints at folding on a foldable', async () => {
    const onToggle = vi.fn();
    render(<LidButton closed={false} canDetect disabled={false} onToggle={onToggle} />);
    expect(screen.getByText('폰을 접으면 뚜껑이 닫혀요')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: '뚜껑 닫기' }));
    expect(onToggle).toHaveBeenCalledWith(true);
  });

  it('opens the lid when closed', async () => {
    const onToggle = vi.fn();
    render(<LidButton closed canDetect={false} disabled={false} onToggle={onToggle} />);
    await userEvent.click(screen.getByRole('button', { name: '뚜껑 열기' }));
    expect(onToggle).toHaveBeenCalledWith(false);
  });

  it('is disabled when there is nothing to bake', () => {
    render(<LidButton closed={false} canDetect={false} disabled onToggle={() => {}} />);
    expect(screen.getByRole('button', { name: '뚜껑 닫기' })).toBeDisabled();
  });
});
