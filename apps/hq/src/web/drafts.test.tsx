// @vitest-environment jsdom
import { act, cleanup, render, renderHook, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { domAnimation, LazyMotion } from 'motion/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ReelsView } from './reels.tsx';
import type { Entry, TripStore } from './trip-store.ts';
import { hasDraft, useDraft, useSending } from './trips-draft.ts';
import { NotesPanel, ReviewForm } from './trips-notes.tsx';
import { SpendView } from './trips-spend.tsx';

/** What is being typed stays when its box closes, until it is saved (#746). */
beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response('{}', { status: 500 })),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const show = (ui: ReactNode) => render(<LazyMotion features={domAnimation}>{ui}</LazyMotion>);
const entry = (id: string, more: Partial<Entry>): Entry => ({
  id,
  kind: 'note',
  scope: 'trip',
  title: '',
  body: '',
  url: '',
  time: '',
  ...more,
});
const tripStore = (entries: Entry[] = [], more: Partial<TripStore> = {}): TripStore => ({
  id: 't',
  status: 'ready',
  entries,
  course: {},
  places: [],
  setCourse: () => {},
  add: vi.fn(async () => null),
  update: vi.fn(async () => null),
  remove: vi.fn(async () => null),
  retry: vi.fn(async () => null),
  ...more,
});
const box = (name: string) => screen.getByRole('textbox', { name });

describe('useDraft', () => {
  it('is forgotten after a save even when the box closed meanwhile', () => {
    const { result, unmount } = renderHook(() => useDraft('k', ''));
    act(() => result.current[1]('적던 글'));
    const clear = result.current[2];
    unmount();
    clear();
    expect(hasDraft('k')).toBe(false);
  });
});

describe('useSending', () => {
  it('sends once at a time and keeps the failure', async () => {
    let fail!: () => void;
    const send = vi.fn(() => new Promise<void>((_, no) => (fail = () => no(new Error('x')))));
    const { result } = renderHook(() => useSending(send));
    let first!: Promise<boolean>;
    act(() => void (first = result.current.run(1)));
    expect(result.current.state).toBe('sending');
    expect(await result.current.run(1)).toBe(false);
    expect(send).toHaveBeenCalledTimes(1);
    await act(async () => {
      fail();
      expect(await first).toBe(false);
    });
    expect(result.current.state).toBe('failed');
  });
});

describe('a reel request', () => {
  const reels = (onRequest: () => Promise<void>) => (
    <ReelsView reels={[]} requests={[]} onRequest={onRequest} now={new Date()} />
  );
  it('comes back after the sheet was closed, and empties once sent', async () => {
    const onRequest = vi.fn(async () => {});
    show(reels(onRequest));
    await userEvent.click(screen.getByRole('button', { name: /새로 만들어 줘/ }));
    await userEvent.type(await screen.findByRole('textbox', { name: '주제' }), '탕수육');
    await userEvent.keyboard('{Escape}');
    await userEvent.click(await screen.findByRole('button', { name: '적던 요청 이어 쓰기' }));
    await waitFor(() => expect(box('주제')).toHaveValue('탕수육'));
    await userEvent.click(screen.getByRole('button', { name: '만들어 줘' }));
    expect(onRequest).toHaveBeenCalledWith({ topic: '탕수육', format: 'auto' });
    expect(await screen.findByRole('button', { name: /새로 만들어 줘/ })).toBeTruthy();
  });

  it('says it failed even when the sheet was closed while sending', async () => {
    let fail!: () => void;
    show(reels(() => new Promise<void>((_, no) => (fail = () => no(new Error('502'))))));
    await userEvent.click(screen.getByRole('button', { name: /새로 만들어 줘/ }));
    await userEvent.type(await screen.findByRole('textbox', { name: '주제' }), '탕수육{Enter}');
    await userEvent.keyboard('{Escape}');
    await act(async () => fail());
    expect(await screen.findByRole('button', { name: /못 보냈어요/ })).toBeTruthy();
  });
});

describe('trip boxes', () => {
  it('a note being edited opens again with the text, and 취소 drops it', async () => {
    const store = tripStore([entry('n1', { body: '원래' })]);
    const ui = <NotesPanel store={store} scope="trip" name="메모" />;
    const first = show(ui);
    await userEvent.click(screen.getByRole('button', { name: '원래 수정' }));
    await userEvent.type(box('메모 수정'), ' 고치는 중');
    first.unmount();
    const second = show(ui);
    expect(box('메모 수정')).toHaveValue('원래 고치는 중');
    await userEvent.click(screen.getByRole('button', { name: '취소' }));
    second.unmount();
    show(ui);
    expect(screen.queryByRole('textbox', { name: '메모 수정' })).toBeNull();
  });

  it('an edit of an offline note stays with it once the note is sent', async () => {
    const at = (id: string) => (
      <NotesPanel store={tripStore([entry(id, { body: '원래' })])} scope="trip" name="메모" />
    );
    const first = show(at('q:u1'));
    await userEvent.click(screen.getByRole('button', { name: '원래 수정' }));
    await userEvent.type(box('메모 수정'), '!');
    first.unmount();
    show(at('u1'));
    expect(box('메모 수정')).toHaveValue('원래!');
  });

  it('a review keeps its stars and line until saved', async () => {
    const ui = <ReviewForm store={tripStore()} scope="p1" />;
    const first = show(ui);
    await userEvent.click(screen.getByRole('button', { name: '별 4개' }));
    await userEvent.type(box('한 줄 후기'), '맛있음');
    first.unmount();
    const second = show(ui);
    expect(box('한 줄 후기')).toHaveValue('맛있음');
    expect(screen.getByRole('button', { name: '별 4개' })).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(screen.getByRole('button', { name: '후기 저장' }));
    second.unmount();
    show(ui);
    expect(box('한 줄 후기')).toHaveValue('');
  });

  it('a prepaid cost and the currency of a spend come back as typed', async () => {
    const ui = <SpendView store={tripStore()} />;
    const first = show(ui);
    await userEvent.click(screen.getByRole('button', { name: /다른 것/ }));
    await userEvent.type(box('무엇'), '유심');
    await userEvent.click(screen.getAllByRole('button', { name: /^엔.*적는 중/ })[0]!);
    await userEvent.type(screen.getByPlaceholderText('얼마 썼어요?'), '12000');
    first.unmount();
    show(ui);
    expect(box('무엇')).toHaveValue('유심');
    expect(screen.getByPlaceholderText('얼마 썼어요?')).toHaveValue('12000');
    expect(screen.queryByRole('button', { name: /^엔.*적는 중/ })).toBeNull();
  });
});
