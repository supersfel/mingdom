// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { domAnimation, LazyMotion } from 'motion/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { NewTask } from '../shared/tasks.ts';
import { StatusControl, TaskForm } from './task-edit.tsx';
import { useSending } from './trips-draft.ts';

beforeEach(() => localStorage.clear());
afterEach(cleanup);
/** The form as the 할 일 screen uses it. */
function Form({ onAdd, onDone }: { onAdd: (t: NewTask) => Promise<void>; onDone: () => void }) {
  const { state, run } = useSending(onAdd);
  return <TaskForm titleId="t" state={state} onAdd={run} onDone={onDone} />;
}
const show = (ui: ReactNode) => render(<LazyMotion features={domAnimation}>{ui}</LazyMotion>);

describe('TaskForm', () => {
  it('adds a one-line to-do; 기능 is the default kind', async () => {
    const onAdd = vi.fn(async () => {});
    const onDone = vi.fn();
    show(<Form onAdd={onAdd} onDone={onDone} />);
    await userEvent.type(screen.getByRole('textbox', { name: '할 일' }), '여행 지도 핀{Enter}');
    expect(onAdd).toHaveBeenCalledWith({ title: '여행 지도 핀', kind: 'feat' });
    expect(onDone).toHaveBeenCalled();
  });

  it('can mark it as something to fix, and will not add an empty line', async () => {
    const onAdd = vi.fn(async () => {});
    show(<Form onAdd={onAdd} onDone={() => {}} />);
    expect(screen.getByRole('button', { name: '추가' })).toBeDisabled();
    await userEvent.click(screen.getByRole('radio', { name: '고칠 것' }));
    await userEvent.type(screen.getByRole('textbox', { name: '할 일' }), '로그인 버그');
    await userEvent.click(screen.getByRole('button', { name: '추가' }));
    expect(onAdd).toHaveBeenCalledWith({ title: '로그인 버그', kind: 'fix' });
  });

  it('keeps the text and says so when adding fails', async () => {
    show(
      <Form
        onAdd={async () => {
          throw new Error('502');
        }}
        onDone={() => {}}
      />,
    );
    await userEvent.type(screen.getByRole('textbox', { name: '할 일' }), '실패할 일{Enter}');
    expect(await screen.findByRole('alert')).toHaveTextContent(/못했어요/);
    expect(screen.getByRole('textbox', { name: '할 일' })).toHaveValue('실패할 일');
  });

  it('keeps what was typed when the sheet closes, until it is added (#746)', async () => {
    const ui = <Form onAdd={async () => {}} onDone={() => {}} />;
    const first = show(ui);
    await userEvent.click(screen.getByRole('radio', { name: '고칠 것' }));
    await userEvent.type(screen.getByRole('textbox', { name: '할 일' }), '적던 일');
    first.unmount();
    const second = show(ui);
    expect(screen.getByRole('textbox', { name: '할 일' })).toHaveValue('적던 일');
    expect(screen.getByRole('radio', { name: '고칠 것' })).toBeChecked();
    await userEvent.click(screen.getByRole('button', { name: '추가' }));
    second.unmount();
    show(ui);
    expect(screen.getByRole('textbox', { name: '할 일' })).toHaveValue('');
  });
});

describe('StatusControl', () => {
  it('moves the to-do with one tap and shows where it is', async () => {
    const onMove = vi.fn(async () => {});
    show(<StatusControl status="todo" onMove={onMove} />);
    expect(screen.getByRole('radio', { name: '할 일' })).toBeChecked();
    await userEvent.click(screen.getByRole('radio', { name: '진행 중' }));
    expect(onMove).toHaveBeenCalledWith('in_progress');
  });

  it('says so when the move fails', async () => {
    show(
      <StatusControl
        status="todo"
        onMove={async () => {
          throw new Error('x');
        }}
      />,
    );
    await userEvent.click(screen.getByRole('radio', { name: '완료' }));
    expect(await screen.findByRole('alert')).toBeTruthy();
  });
});
