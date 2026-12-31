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
      const body = JSON.parse(String(init.body ?? '{}')) as Record<string, unknown>;
      posts.push({ method: init.method, url, body });
      if (fail) return json({ error: '저장 거절' }, 400);
      return json(
        init.method === 'POST' ? { ...row(`x${posts.length}`, ''), ...body } : { ok: true },
      );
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

describe('가게별 방문 조건 (#1006)', () => {
  const visits = JSON.stringify({
    note: '글 첫 부분에 표시해요',
    stops: {
      '23platter': {
        offer: '식사 제공',
        credit: 30000,
        window: ['12:00', '19:00'],
        order: [{ name: '시험 파스타', price: 14000, why: '대표' }],
        tip: '시험 팁',
        shots: ['간판', '음식'],
      },
      jeongche: {
        offer: '식사 제공',
        credit: 10000,
        window: ['12:00', '19:00'],
        order: [{ name: '비싼 회', price: 14000, why: '대표' }],
        tip: '',
        shots: [],
      },
    },
  });
  const openStop = async (name: string) => {
    await open();
    await screen.findByText('글 첫 부분에 표시해요');
    await userEvent.click(screen.getByRole('button', { name: name + ' 자세히 보기' }));
    return screen.findByRole('article', { name });
  };

  it('shows the order that fits what is offered, instead of the general picks', async () => {
    api([row('outing:visits', visits)]);
    const d = await openStop('23플래터');
    expect(within(d).getByText('시험 파스타')).toBeTruthy();
    expect(within(d).queryByText('쉬림프스테이크피자')).toBeNull();
    expect(within(d).getByText(/합계 14,000원/).textContent).toContain('16,000원 남아요');
    expect(within(d).getByText(/12:00–19:00/)).toBeTruthy();
  });

  it('warns when the order costs more than offered or the time cannot be reserved', async () => {
    api([row('outing:visits', visits)]);
    const d = await openStop('정체 (망원정체)');
    expect(within(d).getByText(/4,000원 넘어요/)).toBeTruthy();
    expect(within(d).getByText(/예약할 수 없는 시간/)).toBeTruthy();
  });

  it('saves each tick as its own entry, so quick taps never overwrite each other', async () => {
    api([row('outing:visits', visits)]);
    const d = await openStop('23플래터');
    fireEvent.click(within(d).getByRole('checkbox', { name: '예약했어요' }));
    fireEvent.click(within(d).getByRole('checkbox', { name: '간판' }));
    await waitFor(() => expect(posts).toHaveLength(2));
    expect(posts.map((p) => [p.method, p.body.scope, p.body.body])).toEqual([
      ['POST', 'outing:tick', '23platter:booked'],
      ['POST', 'outing:tick', '23platter:간판'],
    ]);
    expect(await screen.findByText('예약함')).toBeTruthy();
  });

  it('takes a saved tick off again', async () => {
    api([row('outing:visits', visits), row('outing:tick', '23platter:간판')]);
    const d = await openStop('23플래터');
    const box = within(d).getByRole<HTMLInputElement>('checkbox', { name: '간판' });
    expect(box.checked).toBe(true);
    fireEvent.click(box);
    await waitFor(() => expect(box.checked).toBe(false));
    expect(posts[0]!.method).toBe('DELETE');
  });

  it('takes a tick back and says why when it was not saved', async () => {
    api([row('outing:visits', visits)], true);
    const d = await openStop('23플래터');
    const box = within(d).getByRole<HTMLInputElement>('checkbox', { name: '예약했어요' });
    fireEvent.click(box);
    expect((await within(d).findByRole('alert')).textContent).toContain('저장 거절');
    expect(box.checked).toBe(false);
  });
});

describe('여행 목록의 당일치기 카드 (#1124)', () => {
  const card = () => screen.getByRole('button', { name: '홍대 당일치기 열기' });

  it('shows the picked day', async () => {
    api([row('outing:date', '2027-01-02')]);
    show();
    expect(await within(card()).findByText('D-4')).toBeTruthy();
    expect(card().textContent).toContain('1월 2일');
    expect(card().textContent).toContain('13:00부터');
    expect(card().className).not.toContain('is-past');
  });

  it('says so when no day is picked', async () => {
    api([]);
    show();
    expect(await within(card()).findByText('날짜 미정')).toBeTruthy();
  });

  it('greys out and steps back once the day has passed', async () => {
    api([row('outing:date', '2026-12-28')]);
    show();
    expect(await within(card()).findByText('다녀왔어요')).toBeTruthy();
    expect(card().className).toContain('is-past');
  });
});
