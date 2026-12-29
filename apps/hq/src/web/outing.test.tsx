// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LazyMotion, domAnimation } from 'motion/react';
import { OUTINGS } from '@mingdom/trips';
import { TripsView } from './trips.tsx';

vi.mock('./outing-map.tsx', () => ({ default: () => <div>지도</div> }));

const HOME = {
  name: '테스트 집',
  lat: 37.5,
  lng: 126.9,
  placeId: '9',
  go: { leave: '11:10', minutes: 90, text: '지하철로 가요' },
  back: { leave: '22:00', minutes: 95, text: '지하철로 와요' },
};
const row = (scope: string, body: string) => ({
  id: scope,
  kind: 'note',
  scope,
  title: '',
  body,
  url: '',
  time: '',
  rating: 0,
});

let posts: { method: string; url: string; body: Record<string, unknown> }[];
function api(entries: unknown[], fail = false) {
  posts = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const json = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status });
      if (!init?.method) return json({ entries, course: {}, version: '' });
      const body = JSON.parse(String(init.body)) as Record<string, unknown>;
      posts.push({ method: init.method, url, body });
      if (fail) return json({ error: '저장 거절' }, 400);
      return json(init.method === 'POST' ? { ...row('x', ''), ...body } : { ok: true });
    }),
  );
}
const show = () =>
  render(
    <LazyMotion features={domAnimation}>
      <TripsView trips={[]} outings={OUTINGS} today="2026-12-29" header={null} />
    </LazyMotion>,
  );
const open = async () => {
  show();
  await userEvent.click(screen.getByRole('button', { name: '홍대 당일치기 열기' }));
};

beforeEach(() => {
  localStorage.clear();
  window.location.hash = '#projects/travel';
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('홍대 당일치기 화면 (#1002)', () => {
  it('shows home, the four places in order, and home again', async () => {
    api([row('outing:home', JSON.stringify(HOME))]);
    await open();
    await screen.findByText(/11:10/);
    const list = screen.getByRole('list', { name: '코스' });
    const names = within(list)
      .getAllByRole('button')
      .map((b) => b.getAttribute('aria-label'));
    expect(names).toEqual([
      '23플래터 자세히 보기',
      '크랑크랑 자세히 보기',
      '연남주막1987 자세히 보기',
      '정체 (망원정체) 자세히 보기',
    ]);
    expect(within(list).getAllByText('테스트 집')).toHaveLength(2);
  });

  it('links every leg, home included, to Naver directions and nothing to Google', async () => {
    api([row('outing:home', JSON.stringify(HOME))]);
    await open();
    await screen.findByText(/11:10/);
    const legs = screen.getAllByRole('link', { name: /네이버 길찾기/ });
    expect(legs).toHaveLength(5);
    for (const a of legs) expect(a.getAttribute('href')).toContain('map.naver.com/p/directions');
    expect(document.body.innerHTML).not.toContain('google');
  });

  it('says so when home is not saved, and still shows the course', async () => {
    api([]);
    await open();
    expect(await screen.findAllByText(/집 위치를 아직/)).toHaveLength(1);
    expect(screen.getAllByRole('link', { name: /네이버 길찾기/ })).toHaveLength(3);
  });

  it('opens a place with its recommended menus, prices and photo', async () => {
    api([]);
    await open();
    await userEvent.click(screen.getByRole('button', { name: '연남주막1987 자세히 보기' }));
    const detail = await screen.findByRole('article', { name: '연남주막1987' });
    expect(within(detail).getByText('곱도리탕')).toBeTruthy();
    expect(within(detail).getByText('34,000원')).toBeTruthy();
    expect(within(detail).getByRole('img', { name: /연남주막1987/ })).toBeTruthy();
    expect(within(detail).getByRole('link', { name: '📍 네이버지도' })).toBeTruthy();
  });

  it('saves the date once, then changes that same entry', async () => {
    api([row('outing:date', '2027-01-02')]);
    await open();
    expect(await screen.findByText('D-4')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('가는 날'), { target: { value: '2027-01-03' } });
    await waitFor(() => expect(posts).toHaveLength(1));
    expect(posts[0]).toMatchObject({ method: 'PATCH', body: { body: '2027-01-03' } });
    expect(await screen.findByText('D-5')).toBeTruthy();
  });

  it('says when the date could not be saved', async () => {
    api([], true);
    await open();
    await waitFor(() =>
      expect(screen.getByLabelText<HTMLInputElement>('가는 날').disabled).toBe(false),
    );
    fireEvent.change(screen.getByLabelText('가는 날'), { target: { value: '2027-01-03' } });
    expect((await screen.findByRole('alert')).textContent).toContain('저장 거절');
  });

  it('comes back to the course after a refresh', async () => {
    window.location.hash = '#projects/travel/hongdae-day/plan/1';
    api([]);
    show();
    expect(await screen.findByRole('heading', { name: '홍대 당일치기' })).toBeTruthy();
  });
});
