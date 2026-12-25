// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LazyMotion, domAnimation } from 'motion/react';
import { STAYS, STAY_NIGHTS, TRIPS, type Trip } from '@mingdom/trips';
import { TripsView } from './trips.tsx';
import { dropIndex } from './trips-course-item.tsx';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

interface Entry {
  id: string;
  kind: string;
  scope: string;
  title: string;
  body: string;
  url: string;
  time: string;
  rating?: number;
  created_at?: string;
}

/** An in-memory stand-in for /api/trips/:id so the notes UI is tested end to end. */
function stubApi(initial: { entries?: Entry[]; course?: Record<string, string[]> } = {}) {
  const db = {
    entries: [...(initial.entries ?? [])],
    course: initial.course ?? {},
    // Same as the server (#483): a course is saved only over the version the screen last saw.
    version: 1,
  };
  let n = 0;
  const fetchStub = vi.fn(async (url: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET';
    const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {};
    const ok = (data: unknown, status = 200) =>
      new Response(JSON.stringify(data), {
        status,
        headers: { 'content-type': 'application/json' },
      });
    const entry = /\/entries\/([^/]+)$/.exec(url)?.[1];
    if (url.endsWith('/course')) {
      if (typeof body.base === 'string' && body.base !== `v${db.version}`)
        return ok(
          { error: '다른 화면에서 먼저 바뀌었어요.', course: db.course, version: `v${db.version}` },
          409,
        );
      db.course = body.course as Record<string, string[]>;
      db.version++;
      return ok({ ok: true, version: `v${db.version}` });
    }
    // Same rule as the server (trip-data.ts): time is '' or HH:MM.
    if (typeof body.time === 'string' && body.time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(body.time))
      return ok({ error: '시간은 HH:MM 형식이에요.' }, 400);
    if (method === 'POST') {
      // Same as the server (#480): an id the phone made saves once.
      const had = db.entries.find((e) => body.id && e.id === body.id);
      if (had) return ok(had);
      const row = {
        id: (body.id as string | undefined) ?? `e${++n}`,
        kind: body.url ? 'link' : 'note',
        title: '',
        body: '',
        url: '',
        time: '',
        ...body,
      } as Entry;
      db.entries.push(row);
      return ok(row, 201);
    }
    if (method === 'PATCH') {
      Object.assign(
        db.entries.find((e) => e.id === entry)!,
        body,
      );
      return ok({ ok: true });
    }
    if (method === 'DELETE') {
      db.entries = db.entries.filter((e) => e.id !== entry);
      return ok({ ok: true });
    }
    return ok({ entries: db.entries, course: db.course, version: `v${db.version}` });
  });
  vi.stubGlobal('fetch', fetchStub);
  return { db, fetchStub };
}

const trip: Trip = {
  id: 'test-trip',
  emoji: '🗻',
  title: '테스트 여행',
  subtitle: '두 곳 2박 3일',
  stays: {
    nights: STAY_NIGHTS,
    list: STAYS,
  },
  bookings: [
    {
      id: 'flight',
      kind: 'flight',
      title: '트리니티항공 인천 ↔ 나고야 왕복',
      what: '항공권',
      from: '2027-01-12',
      to: '2027-01-16',
      fromTime: '08:00',
      toTime: '10:55',
      estimate: { krw: 840000, basis: '같은 날 다른 항공사 요금으로 어림' },
    },
    {
      id: 'apa',
      kind: 'stay',
      title: '아파 호텔 나고야에키마에',
      what: '숙소 (첫 2박)',
      from: '2027-01-12',
      to: '2027-01-14',
      fromTime: '15:00',
      toTime: '10:00',
      detail: '트윈룸 (금연) · 아고다',
      night: 'nagoya',
      stayId: 'apa-ekimae',
    },
  ],
  googleLists: [
    {
      kind: '맛집',
      icon: '🍜',
      name: '나고야 맛집',
      url: 'https://www.google.com/maps/@/data=!4m3!11m2!2sFOOD!3e3',
      count: 24,
    },
    {
      kind: '숙소',
      icon: '🏨',
      name: '나고야 숙소 (예약함)',
      url: 'https://www.google.com/maps/@/data=!4m3!11m2!2sSTAY!3e3',
      count: 3,
    },
  ],
  packing: [
    { id: 'passport', text: '여권', why: '유효기간 확인' },
    { id: 'yen', text: '엔화' },
  ],
  days: [
    {
      date: '2027-01-12',
      title: '도착',
      plan: [
        { time: '08:00', title: '비행기', kind: 'flight', fixed: true },
        {
          time: '13:00',
          title: '성 구경',
          kind: 'sight',
          place: 'nagoya-castle',
          map: 'Some Castle',
          optionsWhen: '성이 일찍 끝나면',
          options: [
            {
              id: 'a',
              label: 'A',
              title: '따뜻한 카페',
              pick: '쉬기',
              detail: '카페',
              map: 'Warm Cafe',
              tags: ['indoor'],
            },
            {
              id: 'b',
              label: 'B',
              title: '공원 산책',
              pick: '걷기',
              detail: '공원',
              map: 'Park',
              tags: ['walk'],
            },
          ],
        },
      ],
    },
    {
      date: '2027-01-13',
      title: '둘째 날',
      plan: [
        { time: '10:00', title: '시장', map: 'Market' },
        { time: '12:00', title: '점심', kind: 'food' },
      ],
    },
  ],
};

function show(today = '2026-12-03', which: Trip = trip) {
  render(
    <LazyMotion features={domAnimation}>
      <TripsView trips={[which]} today={today} header={<h1>여행</h1>} />
    </LazyMotion>,
  );
}

/** Opens a place's detail (a bottom sheet on the folded phone), closing another one first. */
const details = async (user: ReturnType<typeof userEvent.setup>, name: string | RegExp) => {
  const open = screen.queryByRole('dialog');
  if (open && within(open).queryByRole('heading', { name })) return within(open);
  if (open) await user.click(within(open).getByRole('button', { name: '닫기' }));
  await user.click(
    screen.getByRole('button', {
      name:
        typeof name === 'string'
          ? `${name} 자세히 보기`
          : new RegExp(`${name.source}.* 자세히 보기$`),
    }),
  );
  return within(screen.getByRole('dialog'));
};
/** Opens a place's detail and returns it. */
const openCard = async (user: ReturnType<typeof userEvent.setup>, name: RegExp) => {
  await details(user, name);
  return screen.getByRole('article', { name });
};
/** A candidate's one-line row in the list. */
const row = (name: RegExp) =>
  screen
    .getByRole('button', { name: new RegExp(`${name.source}.* 자세히 보기$`) })
    .closest('.cand') as HTMLElement;
/** The open detail sheet. */
const sheet = () => screen.getByRole('dialog');

const openTrip = async (user: ReturnType<typeof userEvent.setup>) =>
  user.click(screen.getByRole('button', { name: /테스트 여행/ }));
/** 큰 탭 → 하위 탭 (사용자 2026-12-14: 일정 / 후보 / 기록 단방향 구조). */
const SUB_GROUP: Record<string, string> = {
  장소: '후보',
  숙소: '후보',
  '지금 근처': '후보',
  예약: '기록',
  지출: '기록',
  메모: '기록',
  준비물: '기록',
};
const goTo = async (user: ReturnType<typeof userEvent.setup>, name: string) => {
  if (SUB_GROUP[name]) await user.click(screen.getByRole('tab', { name: SUB_GROUP[name] }));
  await user.click(screen.getByRole('tab', { name }));
};
const panel = () => screen.getByRole('region', { name: '갈아탈 옵션' });
/** The first plan with swap options and maps sits folded under the day's timetable. */
const openIdeas = (user: ReturnType<typeof userEvent.setup>) =>
  user.click(screen.getByRole('button', { name: /갈아탈 옵션 보기/ }));
/** Rows of my picked places in the day's timetable (fixed things like flights left out). */
const placeRows = () =>
  within(screen.getByRole('list', { name: '이 날 일정' }))
    .getAllByRole('listitem')
    .filter((li) => li.hasAttribute('data-drag-row'));
const map = () => screen.getByTitle(/지도$/);

describe('trips tab', () => {
  it('lists trips with their dates and countdown', () => {
    show();
    const card = screen.getByRole('button', { name: /테스트 여행/ });
    expect(card).toHaveTextContent('1월 12일 (화) ~ 1월 13일 (수)');
    expect(card).toHaveTextContent('D-40');
  });

  it('has three tabs that each go one way down (사용자 2026-12-14)', async () => {
    stubApi();
    const user = userEvent.setup();
    show();
    await openTrip(user);
    const top = screen.getByRole('tablist', { name: '보기' });
    expect(
      within(top)
        .getAllByRole('tab')
        .map((t) => t.textContent),
    ).toEqual(['일정', '후보', '기록']);
    // the day's guide has no sub tabs and none of the old extras
    expect(screen.queryByRole('tablist', { name: /보기$/, hidden: false })).toBe(top);
    expect(screen.queryByRole('group', { name: '이 날 행선지' })).toBeNull();
    expect(screen.queryByRole('button', { name: /다시 자동 배치/ })).toBeNull();
    await user.click(screen.getByRole('tab', { name: '후보' }));
    expect(
      within(screen.getByRole('tablist', { name: '후보 보기' }))
        .getAllByRole('tab')
        .map((t) => t.textContent),
    ).toEqual(['장소', '숙소', '지금 근처']);
    await user.click(screen.getByRole('tab', { name: '기록' }));
    const log = screen.getByRole('tablist', { name: '기록 보기' });
    expect(
      within(log)
        .getAllByRole('tab')
        .map((t) => t.textContent),
    ).toEqual(['예약', '지출', '메모', '준비물']);
    await user.click(within(log).getByRole('tab', { name: '지출' }));
    await user.click(screen.getByRole('tab', { name: '일정' }));
    await user.click(screen.getByRole('tab', { name: '기록' }));
    expect(screen.getByRole('tab', { name: '지출' })).toHaveAttribute('aria-selected', 'true');
  });

  it('keeps the open trip, view and day in the address, so a refresh lands back there (#347)', async () => {
    stubApi();
    window.history.replaceState(null, '', '#projects/travel/test-trip/spend/2');
    try {
      const user = userEvent.setup();
      show();
      expect(screen.getByRole('heading', { name: '테스트 여행' })).toBeInTheDocument();
      expect(screen.getByRole('tab', { name: '기록' })).toHaveAttribute('aria-selected', 'true');
      expect(screen.getByRole('tab', { name: '지출' })).toHaveAttribute('aria-selected', 'true');
      // 지출·메모 have no day tabs (사용자 2026-12-14); the day is kept for 일정.
      expect(screen.queryByRole('tab', { name: /^2일/ })).toBeNull();
      await user.click(screen.getByRole('tab', { name: '일정' }));
      expect(screen.getByRole('tab', { name: /^2일/ })).toHaveAttribute('aria-selected', 'true');

      await goTo(user, '메모');
      expect(window.location.hash).toBe('#projects/travel/test-trip/notes/2');
      await user.click(screen.getByRole('button', { name: '여행 목록' }));
      expect(window.location.hash).toBe('#projects/travel');
    } finally {
      window.history.replaceState(null, '', '#');
    }
  });

  it('marks what is on now in today’s schedule while travelling (#390)', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2027, 0, 12, 8, 10));
    try {
      stubApi();
      show('2027-01-12');
      await openTrip(userEvent.setup());
      const list = await screen.findByRole('list', { name: '이 날 일정' });
      const now = within(list).getByText('지금');
      expect(now.closest('li')).toHaveTextContent('비행기');
      await userEvent.setup().click(screen.getByRole('tab', { name: /^2일/ }));
      expect(screen.queryByText('지금')).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it('follows a link that changes only the address (#370)', async () => {
    stubApi();
    window.history.replaceState(null, '', '#projects/travel/test-trip/plan/1');
    try {
      show();
      expect(screen.getByRole('tab', { name: '일정' })).toHaveAttribute('aria-selected', 'true');
      act(() => {
        window.history.replaceState(null, '', '#projects/travel/test-trip/spend/2');
        window.dispatchEvent(new HashChangeEvent('hashchange'));
      });
      expect(screen.getByRole('tab', { name: '지출' })).toHaveAttribute('aria-selected', 'true');
      act(() => {
        window.history.replaceState(null, '', '#projects/travel/test-trip/plan/2');
        window.dispatchEvent(new HashChangeEvent('hashchange'));
      });
      expect(screen.getByRole('tab', { name: /^2일/ })).toHaveAttribute('aria-selected', 'true');
      act(() => {
        window.history.replaceState(null, '', '#projects/travel');
        window.dispatchEvent(new HashChangeEvent('hashchange'));
      });
      expect(screen.queryByRole('heading', { name: '테스트 여행' })).toBeNull();
    } finally {
      window.history.replaceState(null, '', '#');
    }
  });

  it('shows the day weather once it is in forecast range, and when it will be before (#353)', async () => {
    const api = stubApi();
    const forecast = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            daily: {
              time: ['2027-01-12'],
              weather_code: [73],
              temperature_2m_max: [1.6],
              temperature_2m_min: [-4.2],
              precipitation_probability_max: [80],
            },
          }),
        ),
    );
    vi.stubGlobal('fetch', (url: string, init?: RequestInit) =>
      url.startsWith('https://api.open-meteo.com/') ? forecast() : api.fetchStub(url, init),
    );
    const user = userEvent.setup();
    show('2027-01-05');
    await openTrip(user);
    expect(await screen.findByText(/🌨️ 눈 2° \/ -4° · 비·눈 80%/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open-Meteo' })).toHaveAttribute(
      'href',
      'https://open-meteo.com/',
    );
    cleanup();

    show('2026-12-03');
    await openTrip(user);
    expect(screen.queryByText(/날씨 예보는/)).toBeNull();
  });

  it('keeps a yen spending log per day with a won estimate (#355)', async () => {
    // No day tabs (사용자 2026-12-14): it goes on the day I write it, older days stack below.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2027, 0, 12, 19, 0));
    onTestFinished(() => void vi.useRealTimers());
    const api = stubApi({
      entries: [
        {
          id: 's0',
          kind: 'spend',
          scope: '2026-12-20',
          title: '쇼핑',
          body: '₩30000',
          url: '',
          time: '',
        },
        {
          id: 's1',
          kind: 'spend',
          scope: '2027-01-12',
          title: '식사',
          body: '1200',
          url: '',
          time: '',
        },
      ],
    });
    vi.stubGlobal('fetch', (url: string, init?: RequestInit) =>
      url.startsWith('https://api.frankfurter.dev/')
        ? Promise.resolve(
            new Response(
              JSON.stringify({ base: 'JPY', date: '2026-12-08', rates: { KRW: 8.2097 } }),
            ),
          )
        : api.fetchStub(url, init),
    );
    const user = userEvent.setup();
    show();
    await openTrip(user);
    await goTo(user, '지출');
    const box = await screen.findByRole('region', { name: '지출' });
    // 원 first, yen in brackets (사용자 2026-12-14)
    expect((await within(box).findAllByText('약 9,900원')).length).toBeGreaterThan(0);
    expect(within(box).getByText('¥1,200')).toBeInTheDocument();
    expect(box).toHaveTextContent('식사 · 약 9,900원 (¥1,200)');
    expect(screen.queryByRole('tab', { name: /^1일/ })).toBeNull();
    const days = within(box).getAllByRole('heading', { level: 3 });
    expect(days.map((h) => h.textContent)).toEqual([
      expect.stringMatching(/^오늘 · 1월 12일 \(화\)/),
      expect.stringMatching(/^12월 20일/),
      // Card payments made before the trip, last (#539).
      expect.stringMatching(/^여행 전 결제/),
    ]);

    await user.click(within(box).getByRole('button', { name: '교통' }));
    await user.type(within(box).getByRole('textbox', { name: '금액' }), '800{Enter}');
    expect(api.db.entries.at(-1)).toMatchObject({
      kind: 'spend',
      scope: '2027-01-12',
      title: '교통',
      body: '800',
    });
    expect(await within(box).findByText('¥2,000')).toBeInTheDocument();
    expect(box).toHaveTextContent('약 16,400원');

    await user.type(within(box).getByRole('textbox', { name: '금액' }), '0{Enter}');
    expect(within(box).getByRole('alert')).toHaveTextContent('금액');
    expect(api.db.entries).toHaveLength(3);

    const whole = screen.getByRole('region', { name: '여행 전체 지출' });
    expect(within(whole).getByText('식사')).toBeInTheDocument();
    expect(within(whole).getAllByText('약 9,900원').length).toBeGreaterThan(0);
    expect(within(whole).getByText('교통')).toBeInTheDocument();

    await user.click(within(box).getByRole('button', { name: '식사 약 9,900원 (¥1,200) 지우기' }));
    expect(await within(box).findByText('¥800')).toBeInTheDocument();
  });

  it('writes spending down offline and sends it once back (#384)', async () => {
    localStorage.clear();
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('{}', { status: 503 })),
    );
    const user = userEvent.setup();
    show();
    await openTrip(user);
    await goTo(user, '지출');
    let box = await screen.findByRole('region', { name: '지출' });
    await user.type(within(box).getByRole('textbox', { name: '금액' }), '1500{Enter}');
    expect(await within(box).findByText('¥1,500')).toBeInTheDocument();
    expect(within(box).queryByRole('alert')).toBeNull();
    expect(within(box).getByText(/연결되면 보낼게요/)).toBeInTheDocument();

    cleanup();
    const api = stubApi();
    show();
    await openTrip(userEvent.setup());
    await vi.waitFor(() =>
      expect(api.db.entries).toEqual([expect.objectContaining({ kind: 'spend', body: '1500' })]),
    );
    await goTo(userEvent.setup(), '지출');
    box = await screen.findByRole('region', { name: '지출' });
    expect(await within(box).findByText('¥1,500')).toBeInTheDocument();
    expect(within(box).queryByText(/연결되면 보낼게요/)).toBeNull();
  });

  it('shows a Japanese line full screen to hand to staff (#358)', async () => {
    stubApi();
    const user = userEvent.setup();
    show();
    await openTrip(user);
    await goTo(user, '준비물');
    const cards = await screen.findByRole('region', { name: '보여주기' });
    // Folded to one line before the trip.
    await user.click(within(cards).getByRole('button', { name: /보여주기/ }));
    await user.click(within(cards).getByRole('button', { name: /계산해 주세요/ }));

    const big = screen.getByRole('dialog', { name: '계산해 주세요' });
    expect(within(big).getByText('お会計をお願いします')).toBeInTheDocument();
    await user.click(big);
    expect(screen.queryByRole('dialog')).toBeNull();

    await user.click(within(cards).getByRole('button', { name: /화장실/ }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('puts the phrase cards first during the trip and folds the packing list (#364)', async () => {
    stubApi();
    const user = userEvent.setup();
    show('2027-01-13');
    await openTrip(user);
    await goTo(user, '준비물');
    const phrases = await screen.findByRole('region', { name: '보여주기' });
    const packing = screen.getByRole('region', { name: '준비물' });
    expect(
      phrases.compareDocumentPosition(packing) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(within(packing).queryByRole('checkbox')).toBeNull();
    await user.click(within(packing).getByRole('button', { name: /준비물 0\/2/ }));
    expect(within(packing).getAllByRole('checkbox')).toHaveLength(2);
  });

  it('copies the day plan as text when the phone cannot share (#368)', async () => {
    stubApi();
    const user = userEvent.setup();
    show();
    await openTrip(user);
    await user.click(screen.getByRole('button', { name: '이 날 일정 보내기' }));
    expect(await screen.findByText('복사했어요')).toBeInTheDocument();
    const text = await navigator.clipboard.readText();
    expect(text).toMatch(/^\[테스트 여행\] 1일 차 · 1월 12일 \(화\)/);
  });

  it('ticks the packing list in one tap and keeps my own items (#349)', async () => {
    const api = stubApi({ course: { packed: ['pack:yen'] } });
    const user = userEvent.setup();
    show();
    await openTrip(user);
    await goTo(user, '준비물');

    const list = await screen.findByRole('region', { name: '준비물' });
    expect(within(list).getByText('1/2 챙김')).toBeInTheDocument();
    expect(within(list).getByRole('checkbox', { name: /엔화/ })).toBeChecked();
    expect(within(list).getByText('유효기간 확인')).toBeInTheDocument();

    await user.click(within(list).getByRole('checkbox', { name: /여권/ }));
    expect(within(list).getByRole('checkbox', { name: /여권/ })).toBeChecked();
    expect(within(list).getByText('다 챙겼어요 2/2')).toBeInTheDocument();
    expect(api.db.course.packed).toEqual(['pack:yen', 'pack:passport']);

    await user.type(within(list).getByRole('textbox', { name: '챙길 것 추가' }), '우산{Enter}');
    expect(api.db.entries.at(-1)).toMatchObject({ kind: 'pack', scope: 'trip', title: '우산' });
    expect(await within(list).findByRole('checkbox', { name: /우산/ })).not.toBeChecked();
    expect(within(list).getByText('2/3 챙김')).toBeInTheDocument();

    await user.click(within(list).getByRole('button', { name: '우산 지우기' }));
    expect(within(list).queryByRole('checkbox', { name: /우산/ })).toBeNull();
    // Not mixed into the free notes.
    expect(screen.queryByText('우산')).toBeNull();
  });

  it('opens on the time slot that has options, with its map inside the app', async () => {
    const user = userEvent.setup();
    show();
    await openTrip(user);
    await openIdeas(user);

    expect(screen.getByRole('heading', { name: '테스트 여행' })).toBeInTheDocument();
    expect(screen.getAllByText('확정').length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: /13:00 성 구경/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(within(panel()).getByText('성이 일찍 끝나면')).toBeInTheDocument();
    expect(within(panel()).getAllByRole('article')).toHaveLength(2);

    expect(map()).toHaveAttribute(
      'src',
      'https://www.google.com/maps?q=Some%20Castle&hl=ko&output=embed',
    );
    const open = screen.getByRole('link', { name: '구글맵에서 열기' });
    expect(open).toHaveAttribute(
      'href',
      'https://www.google.com/maps/search/?api=1&query=Some%20Castle',
    );
    expect(open).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('tapping a time shows that time slot, and points to the slots that have options', async () => {
    const user = userEvent.setup();
    show();
    await openTrip(user);
    await openIdeas(user);

    await user.click(screen.getByRole('button', { name: /08:00 비행기/ }));
    expect(within(panel()).getByText(/이 시간엔 갈아탈 옵션이 없어요/)).toBeInTheDocument();
    expect(screen.queryByTitle(/지도$/)).toBeNull();

    await user.click(within(panel()).getByRole('button', { name: /13:00 성 구경 옵션 보기/ }));
    expect(within(panel()).getAllByRole('article')).toHaveLength(2);
  });

  it('tapping an option shows it on the map', async () => {
    const user = userEvent.setup();
    show();
    await openTrip(user);
    await openIdeas(user);
    await user.click(within(panel()).getByRole('button', { name: /따뜻한 카페 지도에서 보기/ }));
    expect(map()).toHaveAttribute('src', expect.stringContaining('q=Warm%20Cafe'));
    expect(map()).toHaveAttribute('title', '따뜻한 카페 지도');
  });

  it('filters the options by situation', async () => {
    const user = userEvent.setup();
    show();
    await openTrip(user);
    await openIdeas(user);
    await user.click(within(panel()).getByRole('button', { name: '추워서 실내로' }));
    expect(within(panel()).getAllByRole('article')).toHaveLength(1);
    expect(within(panel()).getByText('따뜻한 카페')).toBeInTheDocument();
  });

  it('switches days and goes back to the list', async () => {
    const user = userEvent.setup();
    show();
    await openTrip(user);
    await openIdeas(user);
    const days = screen.getByRole('tablist', { name: '여행 날짜' });
    await user.click(within(days).getByRole('tab', { name: /^2일/ }));
    await openIdeas(user);
    expect(screen.getAllByText('둘째 날').length).toBeGreaterThan(0);
    expect(map()).toHaveAttribute('src', expect.stringContaining('q=Market'));

    await user.click(screen.getByRole('button', { name: '여행 목록' }));
    expect(screen.getByRole('button', { name: /테스트 여행/ })).toBeInTheDocument();
  });

  it('during a trip, opens on today', async () => {
    const user = userEvent.setup();
    show('2027-01-13');
    expect(screen.getByRole('button', { name: /테스트 여행/ })).toHaveTextContent('여행 2일째');
    await openTrip(user);
    expect(screen.getByRole('heading', { name: '둘째 날' })).toBeInTheDocument();
  });
  describe('candidates', () => {
    const openCandidates = async (user: ReturnType<typeof userEvent.setup>) => {
      show();
      await openTrip(user);
      await user.click(screen.getByRole('tab', { name: '후보' }));
    };
    it('shows each place as one line with its hours; the detail has sources and review links', async () => {
      const user = userEvent.setup();
      await openCandidates(user);
      expect(row(/볼더링하우스 노트/)).toHaveTextContent('14:00–24:00');
      const knot = await details(user, /볼더링하우스 노트/);
      expect(knot.getByRole('link', { name: /후기 보기/ })).toHaveAttribute(
        'href',
        expect.stringContaining('search.naver.com'),
      );
      expect(knot.getByRole('link', { name: '📍 구글맵' })).toHaveAttribute('target', '_blank');
      await user.click(knot.getByRole('button', { name: /참고·출처/ }));
      expect(knot.getByRole('link', { name: '공식' })).toBeInTheDocument();
      expect(knot.getByText('2026-12-03 확인')).toBeInTheDocument();
    });

    it('says which trip days a place is closed, with no day picker (사용자 2026-12-14)', async () => {
      const user = userEvent.setup();
      await openCandidates(user);
      expect(screen.queryByRole('tablist', { name: '여행 날짜' })).toBeNull();
      expect(row(/리니어·철도관/)).toHaveTextContent('1/12 휴관');
      expect(row(/아쓰타 호라이켄/)).toHaveTextContent(/1\/13.*휴관/);
      expect(row(/나고야성/)).not.toHaveTextContent('휴관');
    });

    it('filters by area', async () => {
      const user = userEvent.setup();
      await openCandidates(user);
      await user.click(screen.getByRole('button', { name: '게로' }));
      expect(screen.queryByRole('button', { name: /나고야성.* 자세히 보기/ })).toBeNull();
      expect(row(/게로발 온천 박물관/)).toBeInTheDocument();
    });
  });
  describe('course builder', () => {
    beforeEach(() => localStorage.clear());
    const openCourse = async (user: ReturnType<typeof userEvent.setup>) => {
      show();
      await openTrip(user);
      await user.click(screen.getByRole('tab', { name: '후보' }));
    };
    const add = async (user: ReturnType<typeof userEvent.setup>, name: string) => {
      await details(user, name);
      await user.click(screen.getByRole('button', { name: `${name} 일정에 담기` }));
    };
    const goCourse = (user: ReturnType<typeof userEvent.setup>) =>
      user.click(screen.getByRole('tab', { name: '일정' }));

    it('adds candidates to the selected day and shows them in order', async () => {
      const user = userEvent.setup();
      await openCourse(user);
      await add(user, '나고야성');
      await add(user, '오스 상점가');
      await details(user, '나고야성');
      expect(screen.getByRole('button', { name: '나고야성 일정에서 빼기' })).toBeInTheDocument();
      await goCourse(user);
      const items = placeRows();
      expect(items[0]).toHaveTextContent('나고야성');
      expect(items[1]).toHaveTextContent('오스 상점가');
    });

    it('reorders and removes', async () => {
      const user = userEvent.setup();
      await openCourse(user);
      await add(user, '나고야성');
      await add(user, '오스 상점가');
      await goCourse(user);
      await user.click(screen.getByRole('button', { name: '오스 상점가 자세히 보기' }));
      await user.click(screen.getByRole('button', { name: '오스 상점가 위로' }));
      const names = () => placeRows().map((li) => li.textContent);
      expect(names()[0]).toContain('오스 상점가');
      await user.click(screen.getByRole('button', { name: '오스 상점가 빼기' }));
      expect(names()).toHaveLength(1);
    });

    it('warns when a chosen place is closed that day', async () => {
      const user = userEvent.setup();
      await openCourse(user);
      await add(user, '리니어·철도관'); // closed Tue 1/12
      await goCourse(user);
      expect(screen.getByRole('alert')).toHaveTextContent('리니어·철도관');
      expect(screen.getByRole('alert')).toHaveTextContent('휴무');
    });

    it('keeps the course on the phone across visits', async () => {
      const user = userEvent.setup();
      await openCourse(user);
      await add(user, '나고야성');
      cleanup();
      await openCourse(user);
      await details(user, '나고야성');
      expect(screen.getByRole('button', { name: '나고야성 일정에서 빼기' })).toBeInTheDocument();
    });

    it('says so when the day has no course yet', async () => {
      const user = userEvent.setup();
      await openCourse(user);
      await goCourse(user);
      expect(screen.getByText(/아직 고른 곳이 없어요/)).toBeInTheDocument();
    });
  });
  describe('notes, links and my own places (saved on the server)', () => {
    beforeEach(() => localStorage.clear());
    const open = async (user: ReturnType<typeof userEvent.setup>, tab: string) => {
      show();
      await openTrip(user);
      await goTo(user, tab);
    };

    it('writes a memo or a link in one box; it stacks under the day I wrote it (사용자 2026-12-14)', async () => {
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(new Date(2026, 11, 14, 21, 0));
      onTestFinished(() => void vi.useRealTimers());
      const api = stubApi({
        entries: [
          {
            id: 'old',
            kind: 'note',
            scope: 'trip',
            title: '',
            body: '예전 메모',
            url: '',
            time: '',
            created_at: '2026-12-10T03:00:00.000Z',
          },
        ],
      });
      const user = userEvent.setup();
      await open(user, '메모');
      expect(screen.queryByRole('tab', { name: /^1일/ })).toBeNull();
      const feed = await screen.findByRole('region', { name: '메모' });
      await user.type(within(feed).getByLabelText('메모'), '여권 챙기기');
      await user.click(within(feed).getByRole('button', { name: '저장' }));
      expect(await within(feed).findByText('여권 챙기기')).toBeInTheDocument();

      await user.type(within(feed).getByLabelText('메모'), '버스 시간표 https://example.com/bus');
      await user.click(within(feed).getByRole('button', { name: '저장' }));
      const link = await within(feed).findByRole('link', { name: /버스 시간표/ });
      expect(link).toHaveAttribute('href', 'https://example.com/bus');
      expect(api.db.entries.slice(1)).toEqual([
        expect.objectContaining({ scope: '2026-12-14', body: '여권 챙기기', url: '' }),
        expect.objectContaining({
          scope: '2026-12-14',
          body: '버스 시간표',
          url: 'https://example.com/bus',
        }),
      ]);
      // Newest first, under the day it was written.
      const days = within(feed).getAllByRole('heading', { level: 3 });
      expect(days.map((h) => h.textContent)).toEqual([
        expect.stringMatching(/^오늘 · 12월 14일/),
        expect.stringMatching(/^12월 10일/),
      ]);
      const items = within(feed)
        .getAllByRole('listitem')
        .map((li) => li.textContent);
      expect(items[0]).toMatch(/버스 시간표/);
      expect(items[1]).toMatch(/여권 챙기기/);
      expect(items[2]).toMatch(/예전 메모/);
    });

    it('edits and deletes a note', async () => {
      stubApi({
        entries: [
          { id: 'a', kind: 'note', scope: 'trip', title: '', body: '처음 메모', url: '', time: '' },
        ],
      });
      const user = userEvent.setup();
      await open(user, '메모');
      const panel = await screen.findByRole('region', { name: '메모' });
      await user.click(await within(panel).findByRole('button', { name: '처음 메모 수정' }));
      const box = within(panel).getByLabelText('메모 수정');
      await user.clear(box);
      await user.type(box, '고친 메모');
      await user.click(within(panel).getByRole('button', { name: '수정 저장' }));
      expect(await within(panel).findByText('고친 메모')).toBeInTheDocument();
      await user.click(within(panel).getByRole('button', { name: '고친 메모 삭제' }));
      expect(within(panel).queryByText('고친 메모')).not.toBeInTheDocument();
    });

    it('shows a photo with its credit and license on a candidate', async () => {
      stubApi();
      const user = userEvent.setup();
      await open(user, '후보');
      const card = await openCard(user, /나고야성/);
      const img = within(card).getByRole('img', { name: '나고야성 사진' });
      expect(img).toHaveAttribute(
        'src',
        expect.stringMatching(/^https:\/\/thumb\.wikimedia\.org\//),
      );
      expect(img).toHaveAttribute('width');
      expect(within(card).getByRole('link', { name: /사진: / })).toHaveAttribute(
        'href',
        expect.stringContaining('commons.wikimedia.org'),
      );
    });

    it('shows the candidates as pins on a map; a pin opens that place (#163)', async () => {
      stubApi();
      const user = userEvent.setup();
      await open(user, '후보');
      await user.click(screen.getByRole('radio', { name: '지도' }));
      const map = await screen.findByRole('region', { name: '후보 장소 지도' });
      expect(screen.getByText(/좌표 확인 전이라 목록에만/)).toBeInTheDocument();
      // jsdom has no layout for Leaflet's click position; Enter on a focused pin is the same select.
      (await within(map).findByTitle('나고야성')).focus();
      await user.keyboard('{Enter}');
      expect(await await openCard(user, /나고야성/)).toBeInTheDocument();
    });

    it('keeps a note on one candidate place', async () => {
      const api = stubApi();
      const user = userEvent.setup();
      await open(user, '후보');
      const card = await openCard(user, /나고야성/);
      await details(user, '나고야성');
      await user.click(within(card).getByRole('button', { name: '나고야성 메모' }));
      await user.type(within(card).getByLabelText('메모'), '아침 일찍 가기');
      await user.click(within(card).getByRole('button', { name: '저장' }));
      expect(await within(card).findByText('아침 일찍 가기')).toBeInTheDocument();
      expect(api.db.entries[0]).toMatchObject({ scope: 'nagoya-castle', body: '아침 일찍 가기' });
    });

    it('adds my own place to a day and puts it in the course', async () => {
      const api = stubApi();
      const user = userEvent.setup();
      await open(user, '후보');
      await user.click(screen.getByRole('button', { name: '+ 내 장소 추가' }));
      const form = screen.getByRole('form', { name: '내 장소 추가' });
      await user.type(within(form).getByLabelText('이름'), '오스 라멘집');
      await user.type(within(form).getByLabelText('시간 (선택)'), '12:30');
      await user.type(within(form).getByLabelText('메모'), '줄 길면 포기');
      await user.click(within(form).getByRole('button', { name: '장소 저장' }));
      const card = await await openCard(user, /오스 라멘집/);
      expect(card).toHaveTextContent('12:30');
      expect(api.db.entries[0]).toMatchObject({
        kind: 'place',
        scope: '2027-01-12',
        title: '오스 라멘집',
      });

      await details(user, '오스 라멘집');
      await user.click(within(card).getByRole('button', { name: '오스 라멘집 일정에 담기' }));
      await user.click(screen.getByRole('tab', { name: '일정' }));
      expect(
        within(screen.getByRole('list', { name: '이 날 일정' })).getByText('오스 라멘집'),
      ).toBeInTheDocument();
    });

    it('loads the course saved on the server and saves changes back', async () => {
      const api = stubApi({ course: { '2027-01-12': ['nagoya-castle'] } });
      const user = userEvent.setup();
      await open(user, '일정');
      expect(
        await within(await screen.findByRole('list', { name: '이 날 일정' })).findByText(
          '나고야성',
        ),
      ).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: '나고야성 자세히 보기' }));
      await user.click(screen.getByRole('button', { name: '나고야성 빼기' }));
      await vi.waitFor(() => expect(api.db.course).toEqual({}));
    });

    it('shows a place that does not fit the day without a past-midnight time (#712)', async () => {
      const { PLACES } = await import('@mingdom/trips');
      const nagoya = PLACES.filter((p) => p.area === 'nagoya' && !p.id.startsWith('u:'))
        .slice(0, 8)
        .map((p) => p.id);
      stubApi({ course: { '2027-01-12': nagoya } });
      const user = userEvent.setup();
      await open(user, '일정');
      const list = await screen.findByRole('list', { name: '이 날 일정' });
      await within(list).findAllByText(/하루에 다 못 들어가요/);
      expect(list.textContent).not.toMatch(/\b(2[4-9]|3\d):\d\d/);
    });

    it('moves a course saved only on this phone up to the server', async () => {
      localStorage.setItem(
        'mingdom.trips.course.test-trip',
        JSON.stringify({ '2027-01-12': ['osu'] }),
      );
      const api = stubApi();
      const user = userEvent.setup();
      await open(user, '일정');
      await screen.findByRole('list', { name: '이 날 일정' });
      await vi.waitFor(() => expect(api.db.course).toEqual({ '2027-01-12': ['osu'] }));
    });

    it('still works offline: says notes wait on this phone', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn(async () => new Response('{}', { status: 503 })),
      );
      const user = userEvent.setup();
      await open(user, '메모');
      expect(await screen.findByText(/연결되면 보낼게요/)).toBeInTheDocument();
    });

    it('keeps the last notes on this phone, so they can be read offline (#382)', async () => {
      stubApi({
        entries: [
          {
            id: 'e1',
            kind: 'note',
            title: '',
            body: 'JR 바우처 번호 메모',
            url: '',
            time: '',
            scope: 'trip',
          } as Entry,
        ],
      });
      const user = userEvent.setup();
      await open(user, '메모');
      expect(await screen.findByText('JR 바우처 번호 메모')).toBeInTheDocument();
      cleanup();
      vi.stubGlobal(
        'fetch',
        vi.fn(async () => new Response('{}', { status: 503 })),
      );
      await open(userEvent.setup(), '메모');
      expect(await screen.findByText('JR 바우처 번호 메모')).toBeInTheDocument();
    });

    it('sends picks changed offline once back, instead of losing them (#382)', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn(async () => new Response('{}', { status: 503 })),
      );
      const user = userEvent.setup();
      show();
      await openTrip(user);
      await user.click(screen.getByRole('tab', { name: '후보' }));
      await user.click(await screen.findByRole('button', { name: '나고야성 고르기' }));
      cleanup();
      const api = stubApi({ course: { '2027-01-13': ['osu'] } });
      await open(userEvent.setup(), '일정');
      await vi.waitFor(() =>
        expect(api.db.course).toMatchObject({ '2027-01-12': ['nagoya-castle'] }),
      );
      expect(api.db.course['2027-01-13']).toBeUndefined();
    });
  });
  describe('picking builds the course automatically', () => {
    beforeEach(() => localStorage.clear());
    const toCandidates = async (user: ReturnType<typeof userEvent.setup>) => {
      show();
      await openTrip(user);
      await user.click(screen.getByRole('tab', { name: '후보' }));
    };
    const pick = (user: ReturnType<typeof userEvent.setup>, name: string) =>
      user.click(screen.getByRole('button', { name: `${name} 고르기` }));
    const courseNames = () => placeRows().map((li) => li.textContent ?? '');

    it('♥ puts the place on a day by itself and says where it went', async () => {
      const user = userEvent.setup();
      await toCandidates(user);
      await pick(user, '나고야성');
      const card = await openCard(user, /나고야성/);
      expect(card).toHaveTextContent('1월 12일 (화) 일정에 넣었어요');
      expect(
        within(card).getByRole('button', { name: '나고야성 고르기 취소' }),
      ).toBeInTheDocument();
      expect(row(/나고야성/)).toHaveTextContent('1월 12일 (화) 일정에 넣었어요');
      await user.click(screen.getByRole('tab', { name: '일정' }));
      expect(courseNames()[0]).toContain('나고야성');
    });

    it('spreads picks over days and skips a closed day', async () => {
      const user = userEvent.setup();
      await toCandidates(user);
      await pick(user, '리니어·철도관'); // closed Tue 1/12 → goes to 1/13
      expect(await openCard(user, /리니어·철도관/)).toHaveTextContent(
        '1월 13일 (수) 일정에 넣었어요',
      );
    });

    it('explains why a pick has no day, where I pick (후보)', async () => {
      const user = userEvent.setup();
      await toCandidates(user);
      await pick(user, '시라카와고 오기마치 마을');
      const card = await openCard(user, /시라카와고 오기마치 마을/);
      expect(card).toHaveTextContent('시라카와고로 가는 날이 없어요');
      expect(screen.getByRole('region', { name: '못 넣은 곳' })).toHaveTextContent(
        '시라카와고 오기마치 마을',
      );
      // the day's guide stays clean
      await user.click(screen.getByRole('tab', { name: '일정' }));
      expect(screen.queryByRole('region', { name: '못 넣은 곳' })).not.toBeInTheDocument();
    });

    it('un-♥ takes the place off the course', async () => {
      const user = userEvent.setup();
      await toCandidates(user);
      await pick(user, '나고야성');
      await user.click(screen.getByRole('button', { name: '나고야성 고르기 취소' }));
      await user.click(screen.getByRole('tab', { name: '일정' }));
      expect(screen.getByText(/아직 고른 곳이 없어요/)).toBeInTheDocument();
    });
  });
  describe('compact cards and the day timetable', () => {
    beforeEach(() => localStorage.clear());
    it('keeps each row to one line with ♡, and folds sources away inside the detail', async () => {
      const user = userEvent.setup();
      show();
      await openTrip(user);
      await user.click(screen.getByRole('tab', { name: '후보' }));
      expect(within(row(/나고야성/)).getAllByRole('button')).toHaveLength(2);
      expect(
        within(row(/나고야성/)).getByRole('button', { name: '나고야성 고르기' }),
      ).toBeInTheDocument();
      const card = await openCard(user, /나고야성/);
      expect(card).not.toHaveTextContent('2026-12-03 확인');
      await user.click(within(card).getByRole('button', { name: /참고·출처/ }));
      expect(card).toHaveTextContent('2026-12-03 확인');
      expect(within(card).getByRole('link', { name: '나고야성 공식' })).toBeInTheDocument();
    });

    it('says how to get there and how long to stay, on the card (#176)', async () => {
      const user = userEvent.setup();
      show();
      await openTrip(user);
      await user.click(screen.getByRole('tab', { name: '후보' }));
      const card = await openCard(user, /나고야성/);
      expect(card).toHaveTextContent('가는 법');
      expect(card).toHaveTextContent('나고야조역 7번 출구 도보 5분');
      expect(card).toHaveTextContent(/머무는 시간\s*약 120분/);
    });

    it('shows each course stop with an estimated start–end time', async () => {
      const user = userEvent.setup();
      show();
      await openTrip(user);
      await user.click(screen.getByRole('tab', { name: '후보' }));
      await user.click(screen.getByRole('button', { name: '나고야성 고르기' }));
      await user.click(screen.getByRole('button', { name: '미라이 타워 (나고야 TV탑) 고르기' }));
      await user.click(screen.getByRole('tab', { name: '일정' }));
      const items = placeRows();
      expect(items[0]).toHaveTextContent('09:30~11:30');
      await user.click(screen.getByRole('tab', { name: /^2일/ }));
      const second = placeRows();
      expect(second[0]).toHaveTextContent('17:00~18:00'); // evening view place waits for the evening
    });
  });
  describe('whole-trip overview and day route', () => {
    beforeEach(() => localStorage.clear());
    it('lists every day with its stops and times, and opens the day as a Google Maps route', async () => {
      const user = userEvent.setup();
      show();
      await openTrip(user);
      await user.click(screen.getByRole('tab', { name: '후보' }));
      await user.click(screen.getByRole('button', { name: '나고야성 고르기' }));
      await user.click(screen.getByRole('button', { name: '오스 상점가 고르기' }));
      await user.click(screen.getByRole('button', { name: '미라이 타워 (나고야 TV탑) 고르기' }));
      await user.click(screen.getByRole('tab', { name: '일정' }));
      await user.click(screen.getByRole('button', { name: /전체 일정 한눈에/ }));
      const overview = screen.getByRole('list', { name: '전체 일정' });
      expect(within(overview).getByText(/1월 12일/)).toBeInTheDocument();
      expect(within(overview).getByText(/1월 13일/)).toBeInTheDocument();
      expect(overview).toHaveTextContent('나고야성');
      expect(overview).toHaveTextContent('오스 상점가');
      const route = screen.getByRole('link', { name: /경로 지도/ });
      expect(route).toHaveAttribute('href', expect.stringContaining('google.com/maps'));
    });
  });
  describe('my own rating and one-line review', () => {
    beforeEach(() => localStorage.clear());
    it('saves stars and a line, and shows them on the card without opening details', async () => {
      const api = stubApi();
      const user = userEvent.setup();
      show();
      await openTrip(user);
      await user.click(screen.getByRole('tab', { name: '후보' }));
      const card = await openCard(user, /나고야성/);
      await user.click(within(card).getByRole('button', { name: /내 별점·한 줄 후기/ }));
      await user.click(within(card).getByRole('button', { name: '별 4개' }));
      await user.type(within(card).getByLabelText('한 줄 후기'), '아침에 가면 한산');
      await user.click(within(card).getByRole('button', { name: '후기 저장' }));
      expect(await within(card).findByText(/내 별점 ★4/)).toBeInTheDocument();
      expect(card).toHaveTextContent('아침에 가면 한산');
      expect(row(/나고야성/)).toHaveTextContent('★4');
      expect(api.db.entries[0]).toMatchObject({
        kind: 'review',
        scope: 'nagoya-castle',
        rating: 4,
      });
    });

    it('needs a star before saving', async () => {
      stubApi();
      const user = userEvent.setup();
      show();
      await openTrip(user);
      await user.click(screen.getByRole('tab', { name: '후보' }));
      const card = await openCard(user, /나고야성/);
      await user.click(within(card).getByRole('button', { name: /내 별점·한 줄 후기/ }));
      await user.click(within(card).getByRole('button', { name: '후기 저장' }));
      expect(await within(card).findByRole('alert')).toHaveTextContent('별점');
    });
  });

  describe('editing the course', () => {
    beforeEach(() => localStorage.clear());
    const open = async (user: ReturnType<typeof userEvent.setup>, tab: string) => {
      show();
      await openTrip(user);
      await goTo(user, tab);
    };
    const pickTwo = async (user: ReturnType<typeof userEvent.setup>) => {
      await open(user, '후보');
      await user.click(screen.getByRole('button', { name: '나고야성 고르기' }));
      await user.click(screen.getByRole('button', { name: /^오스 상점가 고르기$/ }));
      await user.click(screen.getByRole('tab', { name: '일정' }));
    };

    it('keeps the stop numbers while a row is held and dragged (numbers ran up, 2026-12-10)', async () => {
      localStorage.clear();
      stubApi({
        course: {
          '2027-01-12': ['nagoya-castle', 'mirai-tower'],
          picks: ['nagoya-castle', 'mirai-tower'],
        },
      });
      const user = userEvent.setup();
      show();
      await openTrip(user);
      await screen.findByRole('button', { name: /미라이 타워.* 자세히 보기/ });
      const nums = () => placeRows().map((r) => r.querySelector('.course-item__num')?.textContent);
      await user.click(screen.getByRole('tab', { name: '후보' }));
      await details(user, '오스 상점가');
      await user.click(screen.getByRole('button', { name: '오스 상점가 일정에 담기' }));
      await user.click(screen.getByRole('tab', { name: '일정' }));
      const first = nums();
      expect(first.length).toBeGreaterThan(1);
      expect(first).toEqual(first.map((_, i) => String(i + 1)));
      const handle = screen.getByRole('button', { name: '나고야성 끌어서 순서 바꾸기' });
      fireEvent.pointerDown(handle, { clientY: 10, pointerId: 1 });
      for (const y of [12, 14, 16, 18]) fireEvent.pointerMove(handle, { clientY: y, pointerId: 1 });
      expect(nums()).toEqual(first);
      fireEvent.pointerUp(handle, { clientY: 18, pointerId: 1 });
      expect(nums()).toEqual(first);
    });

    it('drops where the dragged row is let go', () => {
      expect(dropIndex([10, 50, 90], 0, 95)).toBe(2);
      expect(dropIndex([10, 50, 90], 2, 5)).toBe(0);
      expect(dropIndex([10, 50, 90], 1, 52)).toBe(1);
    });

    it('writes a memo right inside a course row', async () => {
      const api = stubApi();
      const user = userEvent.setup();
      await pickTwo(user);
      const card = await details(user, '나고야성');
      await user.click(card.getByRole('button', { name: '나고야성 메모' }));
      await user.type(card.getByLabelText('메모'), '일찍 가기');
      await user.click(card.getByRole('button', { name: '저장' }));
      expect(await card.findByText(/일찍 가기/)).toBeInTheDocument();
      // The row shows the memo in its one line.
      expect(placeRows()[0]).toHaveTextContent('📝 일찍 가기');
      expect(api.db.entries[0]).toMatchObject({ scope: 'nagoya-castle', body: '일찍 가기' });
    });

    it('moves a place to another day from its row', async () => {
      stubApi();
      const user = userEvent.setup();
      await pickTwo(user);
      await user.click(screen.getByRole('button', { name: '나고야성 자세히 보기' }));
      const select = screen.getByLabelText('나고야성 다른 날로');
      await user.selectOptions(
        select,
        select.querySelector('option:nth-child(2)') as HTMLOptionElement,
      );
      await waitFor(() =>
        expect(screen.queryByLabelText('나고야성 다른 날로')).not.toBeInTheDocument(),
      );
      expect(placeRows().map((r) => r.textContent)).not.toContain(
        expect.stringContaining('나고야성'),
      );
    });
  });

  describe('one schedule per day (fixed things + my picks)', () => {
    beforeEach(() => localStorage.clear());

    it('shows the flight in the day and has no separate course tab', async () => {
      stubApi();
      const user = userEvent.setup();
      show();
      await openTrip(user);
      expect(screen.queryByRole('tab', { name: '코스' })).not.toBeInTheDocument();
      const list = screen.getByRole('list', { name: '이 날 일정' });
      expect(list).toHaveTextContent('08:00');
      expect(list).toHaveTextContent('비행기');
      expect(placeRows()).toHaveLength(0);
    });

    it('fills the day with the first plan in one tap, after the flight', async () => {
      const api = stubApi();
      const user = userEvent.setup();
      show();
      await openTrip(user);
      await user.click(screen.getByRole('button', { name: /추천대로 채우기/ }));
      const rows = within(screen.getByRole('list', { name: '이 날 일정' }))
        .getAllByRole('listitem')
        .filter((li) => !li.classList.contains('course-item--sec'));
      expect(rows[0]).toHaveTextContent('비행기');
      expect(rows[1]).toHaveTextContent('나고야성');
      await vi.waitFor(() =>
        expect(api.db.course).toMatchObject({
          '2027-01-12': ['nagoya-castle'],
          picks: ['nagoya-castle'],
        }),
      );
      expect(screen.queryByRole('button', { name: /추천대로 채우기/ })).not.toBeInTheDocument();
    });

    it('a day planned for Shirakawa-go takes Shirakawa-go picks without changing anything', async () => {
      stubApi();
      const user = userEvent.setup();
      render(
        <LazyMotion features={domAnimation}>
          <TripsView
            trips={[
              {
                ...trip,
                days: [trip.days[0]!, { ...trip.days[1]!, area: 'shirakawa' }],
              },
            ]}
            today="2026-12-03"
            header={<h1>여행</h1>}
          />
        </LazyMotion>,
      );
      await openTrip(user);
      await user.click(screen.getByRole('tab', { name: '후보' }));
      await user.click(screen.getByRole('button', { name: '시라카와고 오기마치 마을 고르기' }));
      expect(await openCard(user, /시라카와고 오기마치 마을/)).toHaveTextContent(
        '1월 13일 (수) 일정에 넣었어요',
      );
    });
  });

  describe('details of a stop: on the right when the Fold is open, under the row when folded', () => {
    beforeEach(() => localStorage.clear());

    it('folded: tapping a place opens its photo, facts, map and swap options under it', async () => {
      stubApi({ course: { '2027-01-12': ['nagoya-castle'], picks: ['nagoya-castle'] } });
      const user = userEvent.setup();
      show();
      await openTrip(user);
      expect(screen.queryByRole('img', { name: '나고야성 사진' })).not.toBeInTheDocument();
      await screen.findByRole('button', { name: '나고야성 자세히 보기' });
      const card = await details(user, '나고야성');
      expect(card.getByRole('img', { name: '나고야성 사진' })).toBeInTheDocument();
      expect(card.getByRole('link', { name: '후기 보기' })).toBeInTheDocument();
      expect(card.getByTitle('나고야성 지도')).toBeInTheDocument();
      expect(card.getByText('따뜻한 카페')).toBeInTheDocument(); // the first plan's options
      // Editing the day lives in the detail, not on the row.
      expect(card.getByRole('button', { name: '나고야성 빼기' })).toBeInTheDocument();
      expect(within(placeRows()[0]!).queryByRole('button', { name: '나고야성 빼기' })).toBeNull();
      await user.click(card.getByRole('button', { name: '닫기' }));
      await waitFor(() =>
        expect(screen.queryByRole('img', { name: '나고야성 사진' })).not.toBeInTheDocument(),
      );
    });

    it('Fold open: 후보 also fills the right panel with the first place, then the tapped one', async () => {
      vi.stubGlobal('matchMedia', (q: string) => ({
        matches: true,
        media: q,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }));
      stubApi();
      const user = userEvent.setup();
      show();
      await openTrip(user);
      await user.click(screen.getByRole('tab', { name: '후보' }));
      const side = screen.getByRole('complementary', { name: '자세히 보기' });
      expect(within(side).getByRole('article')).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: /오스 상점가 자세히 보기/ }));
      expect(within(side).getByRole('article', { name: '오스 상점가' })).toBeInTheDocument();
    });

    it('Fold open: shows the first place on the right without a tap, and follows taps', async () => {
      vi.stubGlobal('matchMedia', (q: string) => ({
        matches: true,
        media: q,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }));
      stubApi({ course: { '2027-01-12': ['nagoya-castle'], picks: ['nagoya-castle'] } });
      const user = userEvent.setup();
      show();
      await openTrip(user);
      const side = await screen.findByRole('complementary', { name: '자세히 보기' });
      expect(await within(side).findByText('나고야성')).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: '비행기 자세히 보기' }));
      expect(within(side).getByRole('heading', { name: /비행기/ })).toBeInTheDocument();
      expect(screen.queryByRole('dialog')).toBeNull();
    });
  });

  describe('엄마랑 편하게 (사용자 2026-12-11)', () => {
    it('shows cafes and shopping groups, walking tags and a 걷기 적은 곳 filter', async () => {
      stubApi();
      const user = userEvent.setup();
      show();
      await openTrip(user);
      await user.click(screen.getByRole('tab', { name: '후보' }));
      await user.click(screen.getByRole('radio', { name: '종류별' }));
      expect(screen.getByRole('region', { name: /쉬어가기/ })).toBeInTheDocument();
      expect(screen.getByRole('region', { name: /쇼핑/ })).toHaveTextContent('돈키호테');
      await user.click(screen.getByRole('radio', { name: '추천순' }));
      await user.click(screen.getByRole('button', { name: '🪑 걷기 적은 곳' }));
      const list = screen.getByRole('list', { name: '추천순' });
      const rows = within(list).getAllByRole('listitem');
      expect(rows.length).toBeGreaterThan(3);
      for (const r of rows) expect(r).not.toHaveTextContent('많이 걸어요');
      expect(within(list).queryByText(/시라카와고 마을/)).toBeNull();
    });
  });

  describe('유튜브픽 (#564, 사용자 2026-12-17)', () => {
    beforeEach(() => localStorage.clear());
    it('labels the shops from the video, filters to them and shows what the YouTuber said', async () => {
      stubApi();
      const user = userEvent.setup();
      show();
      await openTrip(user);
      await user.click(screen.getByRole('tab', { name: '후보' }));
      await user.click(screen.getByRole('button', { name: /▶ 유튜브픽 12/ }));
      const list = screen.getByRole('list', { name: '추천순' });
      const rows = within(list).getAllByRole('listitem');
      expect(rows).toHaveLength(12);
      for (const r of rows) expect(r).toHaveTextContent('유튜브픽');
      const card = await openCard(user, /도모요시/);
      const pick = within(card).getByRole('region', { name: '유튜브픽 후기' });
      expect(pick).toHaveTextContent('가오니의 메뉴판GAONI');
      expect(pick).toHaveTextContent(/인생 돈가스/);
      expect(within(pick).getByRole('link', { name: /영상에서 보기 22:56/ })).toHaveAttribute(
        'href',
        'https://youtu.be/qWfwRNz65yI?t=1376',
      );
      // 사진 대신 그 가게 장면을 바로 (#568): 누르면 그 시각부터 재생, 누르기 전엔 영상을 안 불러요.
      expect(within(pick).queryByTitle(/도모요시 장면/)).toBeNull();
      await user.click(within(pick).getByRole('button', { name: /가게 장면 보기/ }));
      const frame = within(pick).getByTitle(/장면/);
      expect(frame.getAttribute('src')).toBe(
        'https://www.youtube-nocookie.com/embed/qWfwRNz65yI?start=1376&autoplay=1&playsinline=1&rel=0',
      );
    });
  });

  it('offers the nearest 유튜브픽 beside a meal in the day, even a meal that names its place (#568)', async () => {
    stubApi();
    const user = userEvent.setup();
    const withMeal: Trip = {
      ...trip,
      days: trip.days.map((d, i) =>
        i === 0
          ? {
              ...d,
              plan: [
                ...d.plan,
                { time: '12:00', title: '점심 · 성 근처', kind: 'food', area: 'nagoya' },
              ],
            }
          : d,
      ),
    };
    show('2026-12-03', withMeal);
    await openTrip(user);
    const line = await screen.findByRole('button', {
      name: /유튜브픽 (근처|추천): /,
    });
    await user.click(line);
    expect(await screen.findByRole('region', { name: '유튜브픽 후기' })).toHaveTextContent(
      '가오니의 메뉴판GAONI',
    );
  });

  it('shows the money still to go out on top of 예약: when, how much, which card (2026-12-17)', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 17, 12, 0));
    try {
      stubApi();
      const user = userEvent.setup();
      show('2026-12-17', { ...trip, bookings: TRIPS[0]!.bookings ?? [] });
      await openTrip(user);
      await goTo(user, '예약');
      const box = await screen.findByRole('region', { name: '앞으로 나갈 돈' });
      const rows = within(box).getAllByRole('listitem');
      expect(rows[0]).toHaveTextContent('1/5');
      expect(rows[0]).toHaveTextContent('다른 아고다 계정에 등록한 카드');
      expect(rows[1]).toHaveTextContent('¥35,133');
      expect(rows[1]).toHaveTextContent('VISA');
      expect(box).toHaveTextContent('미리 충전할 곳은 없어요');
    } finally {
      vi.useRealTimers();
    }
  });

  describe('숙소 (사용자 2026-12-10, 2026-12-14)', () => {
    beforeEach(() => localStorage.clear());
    it('splits the nights; one map has every hotel and nearby place, a pin explains itself', async () => {
      stubApi({ course: { picks: ['nagoya-castle', 'oasis21', 'osu'] } });
      const user = userEvent.setup();
      show();
      await openTrip(user);
      await goTo(user, '숙소');
      for (const name of ['첫 2박 · 1/12 · 1/13', '게로 1박 · 1/14', '마지막 1박 · 1/15'])
        expect(screen.getByRole('region', { name })).toBeInTheDocument();
      const first = screen.getByRole('region', { name: '마지막 1박 · 1/15' });
      const map = await within(first).findByRole('region', { name: '마지막 1박 · 1/15 지도' });
      expect(await within(map).findByText('나고야성')).toBeInTheDocument();
      expect(within(map).getByText('다이와')).toBeInTheDocument();
      expect(within(map).getByText('JR 게이트')).toBeInTheDocument();
      const cards = within(first)
        .getAllByRole('button', { name: /지도에서 보기/ })
        .filter((b) => /♥ 고른 곳까지 평균 약 \d+분/.test(b.textContent ?? ''));
      expect(cards.length).toBeGreaterThanOrEqual(4);
      within(map).getByTitle('오아시스21').focus();
      await user.keyboard('{Enter}');
      const card = within(first).getByRole('article', { name: '오아시스21 설명' });
      expect(card).toHaveTextContent(/에서 약 \d+분/);
      expect(card).toHaveTextContent('♥ 고른 곳');
      within(map)
        .getByTitle(/도미인/)
        .focus();
      await user.keyboard('{Enter}');
      expect(within(first).getByRole('button', { name: /도미인.*지도에서 보기/ })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
    });

    it('shows what I already booked as done, no tap: hotel, flight, and the 미리 낸 돈 rows (사용자 2026-12-14)', async () => {
      const { db } = stubApi();
      const user = userEvent.setup();
      show();
      await openTrip(user);
      await goTo(user, '숙소');
      const first = screen.getByRole('region', { name: '첫 2박 · 1/12 · 1/13' });
      const card = within(first).getByRole('article', { name: '아파 호텔 나고야에키마에 예약' });
      expect(card).toHaveTextContent('✓ 예약 완료');
      // 체크인 → 체크아웃 크게, 몇 박인지 (#576)
      expect(card).toHaveTextContent('1/12(화) 체크인');
      expect(card).toHaveTextContent('1/14(목) 체크아웃');
      expect(card).toHaveTextContent('2박');
      expect(card).toHaveTextContent('트윈룸 (금연) · 아고다');
      // the other hotels and the map wait behind one row
      expect(within(first).queryByRole('region', { name: /지도$/ })).toBeNull();
      expect(within(first).queryByRole('button', { name: '여기로 할래요' })).toBeNull();
      await user.click(within(first).getByRole('button', { name: /지도 · 다른 숙소 \d+곳 보기/ }));
      expect(await within(first).findByRole('region', { name: /지도$/ })).toBeInTheDocument();

      // the booking number is one small field
      await user.click(within(card).getByRole('button', { name: '+ 예약번호·링크' }));
      await user.type(
        within(card).getByRole('textbox', { name: '예약번호나 링크' }),
        '1810134848{Enter}',
      );
      expect(db.entries.find((e) => e.scope === 'booking:nagoya')?.body).toContain(
        '예약번호 1810134848',
      );
      expect(
        await within(first).findByRole('button', { name: '예약번호 1810134848 복사' }),
      ).toBeInTheDocument();
      // then the link goes into the same booking
      await user.click(within(card).getByRole('button', { name: '+ 예약 링크' }));
      await user.type(
        within(card).getByRole('textbox', { name: '예약번호나 링크' }),
        'https://www.agoda.com/trips/shared/abc{Enter}',
      );
      expect(db.entries.filter((e) => e.scope === 'booking:nagoya')).toHaveLength(1);
      expect(await within(card).findByRole('link', { name: '예약 보기' })).toHaveAttribute(
        'href',
        'https://www.agoda.com/trips/shared/abc',
      );

      await goTo(user, '예약');
      const list = screen.getByRole('region', { name: '예약' });
      const cards = within(list).getAllByRole('article');
      expect(cards.map((c) => c.getAttribute('aria-label'))).toEqual([
        '아파 호텔 나고야에키마에 예약',
        '트리니티항공 인천 ↔ 나고야 왕복 예약',
      ]);
      expect(cards[1]).toHaveTextContent('1/12(화) 08:00 → 1/16(토) 10:55');
      await goTo(user, '메모');
      const links = screen.getByRole('region', { name: '예약 링크' });
      expect(
        within(links).getByRole('link', { name: /아파 호텔.*예약 · agoda\.com/ }),
      ).toHaveAttribute('href', 'https://www.agoda.com/trips/shared/abc');

      await goTo(user, '지출');
      const pre = screen.getByRole('region', { name: '미리 낸 돈' });
      expect(pre).toHaveTextContent('항공권');
      await user.click(within(pre).getByRole('button', { name: '숙소 (첫 2박) 금액 넣기' }));
      await user.type(within(pre).getByRole('textbox', { name: '숙소 (첫 2박) 금액' }), '41만 4천');
      await user.click(within(pre).getByRole('button', { name: '저장' }));
      expect(db.entries.find((e) => e.scope === 'trip')).toMatchObject({
        kind: 'spend',
        title: '숙소 (첫 2박) · 아파 호텔 나고야에키마에',
        body: '₩414000',
      });
      expect(pre).toHaveTextContent('414,000원');
      // what I could not know is filled with an estimate, marked so, one tap to correct
      expect(pre).toHaveTextContent('약 840,000원');
      expect(pre).toHaveTextContent('예상 · 같은 날 다른 항공사 요금으로 어림');
      const whole = screen.getByRole('region', { name: '여행 전체 지출' });
      expect(whole).toHaveTextContent('1,254,000원');
      expect(whole).toHaveTextContent('항공권 금액은 예상이에요');
      await user.click(within(pre).getByRole('button', { name: '항공권 실제 금액 넣기' }));
      await user.type(within(pre).getByRole('textbox', { name: '항공권 금액' }), '79만{Enter}');
      expect(whole).toHaveTextContent('1,204,000원');
      expect(within(pre).queryByText(/예상 ·/)).toBeNull();
    });

    it('an amount typed under the old row name still counts as that booking, once', async () => {
      stubApi({
        entries: [
          {
            id: 'p1',
            kind: 'spend',
            scope: 'trip',
            title: '항공권 (인천↔나고야 왕복)',
            body: '₩790000',
            url: '',
            time: '',
          },
        ],
      });
      const user = userEvent.setup();
      show();
      await openTrip(user);
      await goTo(user, '지출');
      const pre = screen.getByRole('region', { name: '미리 낸 돈' });
      expect(within(pre).getAllByRole('listitem')).toHaveLength(2);
      expect(pre).toHaveTextContent('790,000원');
      expect(pre).not.toHaveTextContent('약 840,000원');
      expect(screen.getByRole('region', { name: '여행 전체 지출' })).toHaveTextContent('790,000원');
    });

    it('spend: yen or won in one box, the 엔/원 at its end switches (사용자 2026-12-14)', async () => {
      stubApi();
      const user = userEvent.setup();
      show();
      await openTrip(user);
      await goTo(user, '지출');
      const day = screen.getByRole('region', { name: '지출' });
      await user.type(within(day).getByRole('textbox', { name: '금액' }), '15000원{Enter}');
      expect(day).toHaveTextContent('15,000원');
      await user.click(within(day).getByRole('button', { name: /엔로 적는 중/ }));
      await user.type(within(day).getByRole('textbox', { name: '금액' }), '2000{Enter}');
      expect(day).toHaveTextContent('2,000원');
    });

    it('pastes a booking once: a short summary of what was read, then save (사용자 2026-12-14)', async () => {
      const { db } = stubApi();
      const user = userEvent.setup();
      show();
      await openTrip(user);
      await goTo(user, '숙소');
      const gero = screen.getByRole('region', { name: '게로 1박 · 1/14' });
      await user.click(within(gero).getByRole('button', { name: '예약했어요 · 예약 내용 넣기' }));
      const box = within(gero).getByRole('region', { name: '예약 넣기' });
      // no form wall: one box and the summary
      expect(within(box).queryByRole('combobox')).toBeNull();
      expect(within(box).queryByLabelText('시작')).toBeNull();
      await user.click(within(box).getByRole('textbox', { name: '예약 내용' }));
      await user.paste(
        '水明館 予約番号 77123\n2027年1月14日 チェックイン 2027年1月15日 チェックアウト\nhttps://www.jalan.net/yad1/',
      );
      expect(box).toHaveTextContent('스이메이칸');
      expect(box).toHaveTextContent('1/14(목) → 1/15(금)');
      expect(box).toHaveTextContent('77123');
      await user.click(within(box).getByRole('button', { name: '저장' }));
      expect(db.course['stay:gero']).toEqual(['suimeikan', 'booked']);
      expect(
        await within(gero).findByRole('article', { name: '스이메이칸 예약' }),
      ).toHaveTextContent('1/14(목) → 1/15(금)');
    });

    it('a chosen hotel is preset when I say I booked it; how to book stays folded', async () => {
      const { db } = stubApi();
      const user = userEvent.setup();
      show();
      await openTrip(user);
      await goTo(user, '숙소');
      expect(screen.queryByRole('tablist', { name: '여행 날짜' })).toBeNull();
      const gero = screen.getByRole('region', { name: '게로 1박 · 1/14' });
      const row = within(gero).getByRole('button', { name: '스이메이칸 지도에서 보기' });
      expect(row).toHaveTextContent('19,800엔');
      // 후가쿠 is the booked first choice now (#477), so open 스이메이칸's card first
      await user.click(row);
      expect(within(gero).getByRole('link', { name: /KNT/ })).toHaveAttribute(
        'href',
        expect.stringMatching(/^https:\/\/www\.knt\.co\.jp\//),
      );
      await user.click(within(gero).getByRole('button', { name: '여기로 할래요' }));
      expect(db.course['stay:gero']).toEqual(['suimeikan']);
      expect(within(gero).getByRole('status')).toHaveTextContent('고른 곳');
      await user.click(within(gero).getByRole('button', { name: '예약했어요 · 예약 내용 넣기' }));
      const box = within(gero).getByRole('region', { name: '예약 넣기' });
      expect(box).toHaveTextContent('스이메이칸');
      await user.click(within(box).getByRole('button', { name: '저장' }));
      expect(db.course['stay:gero']).toEqual(['suimeikan', 'booked']);
      expect(
        await within(gero).findByRole('article', { name: '스이메이칸 예약' }),
      ).toBeInTheDocument();
      const how = screen.getByRole('region', { name: '예약하는 법' });
      await user.click(within(how).getByRole('button', { name: '예약하는 법' }));
      expect(within(how).getAllByRole('listitem').length).toBeGreaterThanOrEqual(4);
      await user.click(within(how).getByRole('button', { name: /짐 보관 요청/ }));
      expect(within(how).getByText(/大きい荷物を預かって/)).toBeInTheDocument();
    });
  });

  describe('candidates grouped by kind', () => {
    it('근처: nearest open places from my position, asked only on tap (사용자 2026-12-10)', async () => {
      stubApi();
      const getCurrentPosition = vi.fn((ok: PositionCallback) =>
        ok({ coords: { latitude: 35.1709, longitude: 136.8815 } } as GeolocationPosition),
      );
      vi.stubGlobal('navigator', { ...navigator, geolocation: { getCurrentPosition } });
      const user = userEvent.setup();
      show();
      await openTrip(user);
      await goTo(user, '지금 근처');
      expect(getCurrentPosition).not.toHaveBeenCalled();
      await user.click(screen.getByRole('button', { name: '내 위치로 찾기' }));
      expect(getCurrentPosition).toHaveBeenCalledOnce();
      const list = screen.getByRole('list', { name: '가까운 순' });
      const rows = within(list).getAllByRole('listitem');
      expect(rows.length).toBeGreaterThan(0);
      expect(rows[0]).toHaveTextContent(/걸어서 \d+분|이동 약 \d+분/);
    });

    it('근처: the side panel on the open Fold is the nearest place, nothing before a search (#739)', async () => {
      stubApi();
      vi.stubGlobal('matchMedia', (q: string) => ({
        matches: true,
        media: q,
        addEventListener: () => {},
        removeEventListener: () => {},
      }));
      const user = userEvent.setup();
      show();
      await openTrip(user);
      await goTo(user, '지금 근처');
      const side = screen.getByRole('complementary', { name: '자세히 보기' });
      expect(side).toHaveTextContent('왼쪽에서 하나 고르면 여기 자세히 나와요');
      await user.click(screen.getByRole('button', { name: '나고야역 기준' }));
      const first = within(screen.getByRole('list', { name: '가까운 순' })).getAllByRole('button', {
        name: /자세히 보기$/,
      })[0]!;
      const name = first.getAttribute('aria-label')!.replace(/ 자세히 보기$/, '');
      expect(within(side).getByRole('article', { name })).toBeInTheDocument();
    });

    it('근처: far from Japan says so, and 나고야역 can stand in', async () => {
      stubApi();
      vi.stubGlobal('navigator', {
        ...navigator,
        geolocation: {
          getCurrentPosition: (ok: PositionCallback) =>
            ok({ coords: { latitude: 37.5665, longitude: 126.978 } } as GeolocationPosition),
        },
      });
      const user = userEvent.setup();
      show();
      await openTrip(user);
      await goTo(user, '지금 근처');
      await user.click(screen.getByRole('button', { name: '내 위치로 찾기' }));
      expect(screen.getByText(/50km 안에 없어요/)).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: '나고야역 기준' }));
      expect(screen.getByRole('list', { name: '가까운 순' })).toBeInTheDocument();
    });

    it('lists by my ranking first, with the reason in the detail (사용자 2026-12-10)', async () => {
      stubApi();
      const user = userEvent.setup();
      show();
      await openTrip(user);
      await user.click(screen.getByRole('tab', { name: '후보' }));
      const list = screen.getByRole('list', { name: '추천순' });
      const first = within(list).getAllByRole('listitem')[0]!;
      expect(first).toHaveTextContent('시라카와고');
      const card = await openCard(user, /나고야성/);
      expect(card).toHaveTextContent(/추천 2위/);
    });

    beforeEach(() => localStorage.clear());
    it('groups by kind and can show only my picks', async () => {
      stubApi();
      const user = userEvent.setup();
      show();
      await openTrip(user);
      await user.click(screen.getByRole('tab', { name: '후보' }));
      await user.click(screen.getByRole('radio', { name: '종류별' }));
      const food = screen.getByRole('region', { name: /맛집/ });
      expect(
        within(food).getByRole('button', { name: /아쓰타 호라이켄.* 자세히 보기/ }),
      ).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: '나고야성 고르기' }));
      await user.click(screen.getByRole('button', { name: /♥ 고른 곳 1/ }));
      expect(screen.getAllByRole('button', { name: / 자세히 보기$/ })).toHaveLength(1);
      expect(await openCard(user, /나고야성/)).toBeInTheDocument();
    });
  });

  it('shows the estimated travel time to the next place', async () => {
    localStorage.clear();
    stubApi({
      course: {
        '2027-01-12': ['nagoya-castle', 'mirai-tower'],
        picks: ['nagoya-castle', 'mirai-tower'],
      },
    });
    const user = userEvent.setup();
    show();
    await openTrip(user);
    await screen.findByRole('button', { name: /미라이 타워.* 자세히 보기/ });
    expect(placeRows()[1]).toHaveTextContent(/이동 약 \d+분 \(예상\)/);
    expect(placeRows()[0]).not.toHaveTextContent('이동 약');
  });

  it('shows a photo on each stop and opens transit directions from the stop before (#406)', async () => {
    localStorage.clear();
    stubApi({
      course: {
        '2027-01-12': ['nagoya-castle', 'mirai-tower'],
        picks: ['nagoya-castle', 'mirai-tower'],
      },
    });
    const user = userEvent.setup();
    show();
    await openTrip(user);
    await screen.findByRole('button', { name: /미라이 타워.* 자세히 보기/ });
    expect(placeRows()[0]!.querySelector('img.course-item__thumb')).not.toBeNull();
    const leg = screen.getByRole('link', { name: /나고야성 → 미라이 타워.*대중교통/ });
    const url = new URL(leg.getAttribute('href')!);
    expect(url.searchParams.get('travelmode')).toBe('transit');
    expect(url.searchParams.get('destination')).toMatch(/MIRAI TOWER/);
  });

  it('points out free time in the day and fills it in one tap', async () => {
    localStorage.clear();
    const api = stubApi({
      course: {
        '2027-01-12': ['nagoya-castle', 'mirai-tower'],
        picks: ['nagoya-castle', 'mirai-tower'],
      },
    });
    const user = userEvent.setup();
    show();
    await openTrip(user);
    expect(await screen.findByText(/빈 시간 \d\d:\d\d–\d\d:\d\d/)).toBeInTheDocument();
    const add = screen.getAllByRole('button', { name: /^빈 시간에 .* 넣기$/ })[0]!;
    const name = add.getAttribute('aria-label')!.replace('빈 시간에 ', '').replace(' 넣기', '');
    await user.click(add);
    expect(
      placeRows()
        .map((r) => r.textContent)
        .join(),
    ).toContain(name.split(' (')[0]);
    await vi.waitFor(() => expect(api.db.course['2027-01-12']).toHaveLength(3));
  });

  it('suggests restaurants under a lunch and puts one right after it in one tap (#399)', async () => {
    localStorage.clear();
    const api = stubApi({ course: { '2027-01-12': [], picks: [] } });
    const user = userEvent.setup();
    show();
    await openTrip(user);
    await user.click(await screen.findByRole('tab', { name: /13일/ }));
    const meal = await screen.findByRole('group', { name: '근처 맛집' });
    // Folded to one line until tapped (#408).
    expect(meal).not.toHaveTextContent(/영업/);
    await user.click(within(meal).getByRole('button', { name: /여기서 먹어 볼까요/ }));
    // Each card says what it is before you add it (#401).
    expect(meal).toHaveTextContent(/영업/);
    const more = within(meal).getAllByRole('button', { name: / 자세히$/ })[0]!;
    await user.click(more);
    const shop = more.getAttribute('aria-label')!.replace(/ 자세히$/, '');
    const card = screen.getByRole('article', { name: shop });
    expect(card).toBeInTheDocument();
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: '닫기' }));
    const add = within(meal).getAllByRole('button', { name: /넣기$/ })[0]!;
    const name = add
      .getAttribute('aria-label')!
      .replace(/^.*점심에 /, '')
      .replace(' 넣기', '');
    await user.click(add);
    await vi.waitFor(() => expect(api.db.course['2027-01-13']).toHaveLength(1));
    expect(placeRows()[0]).toHaveTextContent(name.split(' (')[0]!);
    // Once a restaurant follows the lunch, the suggestions step aside.
    expect(screen.queryByRole('group', { name: '근처 맛집' })).toBeNull();
  });

  it('gives a file that puts every candidate on my Google map as pins (사용자 2026-12-14)', async () => {
    stubApi();
    const made: Blob[] = [];
    vi.stubGlobal(
      'URL',
      Object.assign(URL, {
        createObjectURL: (b: Blob) => (made.push(b), 'blob:x'),
        revokeObjectURL: () => {},
      }),
    );
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const user = userEvent.setup();
    show();
    await openTrip(user);
    await goTo(user, '장소');
    const card = screen.getByRole('region', { name: '구글 지도에 핀 찍기' });
    await user.click(within(card).getByRole('button', { name: /파일로 받기/ }));
    await user.click(within(card).getByRole('button', { name: '파일 받기' }));
    expect(click).toHaveBeenCalled();
    const kml = await made[0]!.text();
    expect(kml).toContain('<name>나고야성</name>');
    // Only the hotel that is booked, not every candidate (#778).
    expect(kml).toContain('<Folder><name>🏨 숙소</name><Placemark><name>아파 호텔');
    expect(kml).not.toContain('유노시마칸');
    expect(kml).toContain('구글 후기: https://www.google.com/maps/search/');
    // How to import it, right there.
    expect(within(card).getByRole('link', { name: '구글 내 지도' })).toHaveAttribute(
      'href',
      'https://www.google.com/maps/d/',
    );
    click.mockRestore();
  });

  it('opens each of my Google Maps lists in one tap, the file import folded away (#452, #778)', async () => {
    stubApi();
    const user = userEvent.setup();
    show();
    await openTrip(user);
    await goTo(user, '장소');
    const card = screen.getByRole('region', { name: '구글 지도에 핀 찍기' });
    expect(within(card).getAllByRole('link')).toHaveLength(2);
    expect(within(card).getByRole('link', { name: '구글맵에서 맛집 24곳 열기' })).toHaveAttribute(
      'href',
      'https://www.google.com/maps/@/data=!4m3!11m2!2sFOOD!3e3',
    );
    expect(within(card).getByRole('link', { name: '구글맵에서 숙소 3곳 열기' })).toHaveAttribute(
      'href',
      'https://www.google.com/maps/@/data=!4m3!11m2!2sSTAY!3e3',
    );
    expect(within(card).queryByRole('button', { name: '파일 받기' })).toBeNull();
    await user.click(within(card).getByRole('button', { name: /파일로 받기/ }));
    expect(within(card).getByRole('button', { name: '파일 받기' })).toBeInTheDocument();
  });

  it('collects every note and my reviews in the 메모 tab', async () => {
    localStorage.clear();
    stubApi({
      entries: [
        {
          id: 'n1',
          kind: 'note',
          scope: 'nagoya-castle',
          title: '',
          body: '아침 일찍',
          url: '',
          time: '',
        },
        {
          id: 'n2',
          kind: 'note',
          scope: '2027-01-13',
          title: '',
          body: '도시락',
          url: '',
          time: '',
        },
        {
          id: 'r1',
          kind: 'review',
          scope: 'osu',
          title: '',
          body: '재밌음',
          url: '',
          time: '',
          rating: 5,
        },
      ],
    });
    const user = userEvent.setup();
    show();
    await openTrip(user);
    await goTo(user, '메모');
    const feed = await screen.findByRole('region', { name: '메모' });
    const early = within(feed).getByText('아침 일찍').closest('li')!;
    expect(early).toHaveTextContent('나고야성');
    expect(within(feed).getByText('도시락')).toBeInTheDocument();
    expect(
      within(screen.getByRole('region', { name: '내 후기' })).getByText(/★5 · 재밌음/),
    ).toBeInTheDocument();
  });

  describe('저장이 안 된 기록은 절대 말없이 사라지지 않음 (#475, 사용자 2026-12-14)', () => {
    beforeEach(() => localStorage.clear());
    const unreachable = () =>
      vi.stubGlobal(
        'fetch',
        vi.fn(async () => {
          throw new TypeError('Failed to fetch');
        }),
      );
    const addOther = async (
      user: ReturnType<typeof userEvent.setup>,
      text: string,
      name: string,
    ) => {
      const list = screen.getByRole('region', { name: '예약' });
      await user.click(within(list).getByRole('button', { name: '+ 다른 예약 넣기' }));
      const box = within(list).getByRole('region', { name: '예약 넣기' });
      await user.type(within(box).getByRole('textbox', { name: '예약 내용' }), text);
      const title = within(box).getByRole('textbox', { name: '예약 이름' });
      await user.clear(title);
      await user.type(title, name);
      await user.click(within(box).getByRole('button', { name: '저장' }));
    };

    it('keeps a booking the server refused, says so, and sends it again on one tap', async () => {
      unreachable();
      let user = userEvent.setup();
      show();
      await openTrip(user);
      await goTo(user, '예약');
      await addOther(user, '버스 예약 완료', '시라카와고 버스투어');
      let card = await screen.findByRole('article', { name: '시라카와고 버스투어 예약' });
      expect(card).toHaveTextContent('이 폰에만 있어요');

      // Back online, but the server refuses it (a rule it broke, a bug, …): it must stay.
      cleanup();
      const api = stubApi();
      const accept = api.fetchStub.getMockImplementation()!;
      let refuse = true;
      api.fetchStub.mockImplementation(async (url: string, init?: RequestInit) =>
        refuse && init?.method === 'POST'
          ? new Response(JSON.stringify({ error: '제목이 너무 길어요.' }), {
              status: 400,
              headers: { 'content-type': 'application/json' },
            })
          : accept(url, init),
      );
      user = userEvent.setup();
      show();
      await openTrip(user);
      await goTo(user, '예약');
      card = await screen.findByRole('article', { name: '시라카와고 버스투어 예약' });
      expect(await within(card).findByText(/저장 못 했어요/)).toHaveTextContent(
        '제목이 너무 길어요.',
      );
      expect(api.db.entries).toEqual([]);

      refuse = false;
      await user.click(within(card).getByRole('button', { name: '다시 보내기' }));
      await vi.waitFor(() =>
        expect(api.db.entries).toEqual([
          expect.objectContaining({ scope: 'booking:other', title: '시라카와고 버스투어' }),
        ]),
      );
      await vi.waitFor(() =>
        expect(
          within(screen.getByRole('article', { name: '시라카와고 버스투어 예약' })).queryByText(
            /저장 못 했어요|이 폰에만/,
          ),
        ).toBeNull(),
      );
      expect(screen.getByRole('article', { name: '시라카와고 버스투어 예약' })).toHaveTextContent(
        '✓ 예약 완료',
      );
    });

    it('saves once when the reply was lost and it is sent again (#480)', async () => {
      const api = stubApi();
      const accept = api.fetchStub.getMockImplementation()!;
      // The server saves it, but the reply never reaches the phone (a tunnel, hotel Wi-Fi).
      api.fetchStub.mockImplementation(async (url: string, init?: RequestInit) => {
        const res = await accept(url, init);
        if (init?.method === 'POST') throw new TypeError('Failed to fetch');
        return res;
      });
      let user = userEvent.setup();
      show();
      await openTrip(user);
      await goTo(user, '지출');
      const box = await screen.findByRole('region', { name: '지출' });
      await user.type(within(box).getByRole('textbox', { name: '금액' }), '1500{Enter}');
      await vi.waitFor(() => expect(api.db.entries).toHaveLength(1));

      cleanup();
      api.fetchStub.mockImplementation(accept);
      user = userEvent.setup();
      show();
      await openTrip(user);
      await vi.waitFor(() =>
        expect(localStorage.getItem('mingdom.trips.queue.test-trip')).toBeNull(),
      );
      expect(api.db.entries).toHaveLength(1);
    });

    it('a booking with a date in a hotel night can still be named and saved as its own', async () => {
      const api = stubApi();
      const user = userEvent.setup();
      show();
      await openTrip(user);
      await goTo(user, '예약');
      await addOther(user, '2027-01-13 버스 예약', '시라카와고 버스투어');
      await vi.waitFor(() =>
        expect(api.db.entries).toEqual([
          expect.objectContaining({ scope: 'booking:other', title: '시라카와고 버스투어' }),
        ]),
      );
      expect(api.db.entries[0]!.body).toContain('날짜 2027-01-13');
    });

    it('does not overwrite what another screen changed in the meantime (#483)', async () => {
      const api = stubApi({
        course: { picks: ['nagoya-castle'], '2027-01-12': ['nagoya-castle'] },
      });
      const user = userEvent.setup();
      show();
      await openTrip(user);
      await user.click(screen.getByRole('tab', { name: '후보' }));
      await screen.findByRole('button', { name: /^오스 상점가 고르기$/ });
      // Meanwhile the open Fold screen chose the Gero hotel and saved it.
      api.db.course = { ...api.db.course, 'stay:gero': ['other-screen-hotel'] };
      api.db.version++;
      await user.click(screen.getByRole('button', { name: /^오스 상점가 고르기$/ }));
      await vi.waitFor(() => {
        expect(api.db.course['stay:gero']).toEqual(['other-screen-hotel']);
        expect(api.db.course.picks).toEqual(expect.arrayContaining(['nagoya-castle', 'osu']));
      });
    });

    it('keeps what I was typing when I switch tabs and come back (#485)', async () => {
      const api = stubApi();
      const user = userEvent.setup();
      show();
      await openTrip(user);
      await goTo(user, '예약');
      let list = screen.getByRole('region', { name: '예약' });
      await user.click(within(list).getByRole('button', { name: '+ 다른 예약 넣기' }));
      await user.type(within(list).getByRole('textbox', { name: '예약 내용' }), '버스 예약 완료');
      await user.type(within(list).getByRole('textbox', { name: '예약 이름' }), '시라카와고 버스');
      await goTo(user, '메모');
      await user.type(screen.getByRole('textbox', { name: '메모' }), 'JR 패스 바우처');
      await goTo(user, '예약');
      list = screen.getByRole('region', { name: '예약' });
      expect(within(list).getByRole('textbox', { name: '예약 내용' })).toHaveValue(
        '버스 예약 완료',
      );
      expect(within(list).getByRole('textbox', { name: '예약 이름' })).toHaveValue(
        '시라카와고 버스',
      );
      await user.click(within(list).getByRole('button', { name: '저장' }));
      await vi.waitFor(() => expect(api.db.entries).toHaveLength(1));
      await goTo(user, '메모');
      expect(screen.getByRole('textbox', { name: '메모' })).toHaveValue('JR 패스 바우처');
      // Saved: the booking box is empty next time.
      await goTo(user, '예약');
      list = screen.getByRole('region', { name: '예약' });
      await user.click(within(list).getByRole('button', { name: '+ 다른 예약 넣기' }));
      expect(within(list).getByRole('textbox', { name: '예약 내용' })).toHaveValue('');
    });

    it('lets me write a memo offline, to send once back (#485)', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn(async () => {
          throw new TypeError('Failed to fetch');
        }),
      );
      const user = userEvent.setup();
      show();
      await openTrip(user);
      await goTo(user, '메모');
      await user.type(await screen.findByRole('textbox', { name: '메모' }), '오프라인 메모');
      await user.click(screen.getByRole('button', { name: '저장' }));
      expect(await screen.findByText('오프라인 메모')).toBeInTheDocument();
      expect(screen.getAllByText(/이 폰에만 있어요/).length).toBeGreaterThan(0);
    });

    it('keeps the chosen hotel when the course kept on this phone is sent up', async () => {
      localStorage.setItem(
        'mingdom.trips.course.test-trip',
        JSON.stringify({ 'stay:nagoya': ['apa-ekimae', 'booked'], picks: ['nagoya-castle'] }),
      );
      localStorage.setItem('mingdom.trips.dirty.test-trip', '1');
      const api = stubApi();
      show();
      await openTrip(userEvent.setup());
      await vi.waitFor(() =>
        expect(api.db.course).toMatchObject({ 'stay:nagoya': ['apa-ekimae', 'booked'] }),
      );
    });
  });
});

describe('기차 예약 (사용자 2026-12-15 "당일 역에서 뭐 해야 하는지 가이드, 지출, 메모에 링크")', () => {
  const train: Trip = {
    ...trip,
    bookings: [
      ...(trip.bookings ?? []),
      {
        id: 'hida-5',
        kind: 'train',
        title: '특급 히다 5호 나고야 → 게로',
        what: '기차 (갈 때)',
        from: '2027-01-12',
        to: '2027-01-12',
        fromTime: '09:39',
        toTime: '11:29',
        seat: '6호차 7번 A·B석',
        detail: '지정석 2명',
        paid: { jpy: 9880, basis: '결제 9,000엔 + 자유석 표 환불 수수료 880엔', on: '2026-12-15' },
        steps: ['개찰구 밖 지정석 발매기로 가요', '결제한 카드를 넣고 인증번호 4자리'],
        links: [{ label: '예약 확인·변경·환불', url: 'https://e5489.jr-odekake.net/x' }],
      },
    ],
    days: trip.days.map((d, i) =>
      i === 0
        ? {
            ...d,
            plan: [
              ...d.plan,
              {
                time: '09:39',
                title: '특급 히다 5호 나고야 → 게로',
                kind: 'train',
                note: '왼쪽 창가(A)가 강 쪽',
                map: 'Nagoya Station',
                mapLabel: '나고야역',
                booking: 'hida-5',
              },
            ],
          }
        : d,
    ),
  };

  it('shows the day at a glance: bookings of the day, 오전·오후·저녁, booked rows marked (시안 2026-12-15)', async () => {
    stubApi();
    const user = userEvent.setup();
    show('2026-12-03', train);
    await openTrip(user);
    const today = await screen.findByRole('region', { name: '오늘 예약한 것' });
    expect(today).toHaveTextContent('09:39 → 11:29');
    expect(today).toHaveTextContent('6호차 7번 A·B석');
    expect(today).toHaveTextContent('체크인 15:00');
    const list = screen.getByRole('list', { name: '이 날 일정' });
    expect(within(list).getByText('오전')).toBeInTheDocument();
    const row = within(list)
      .getByRole('button', { name: '특급 히다 5호 나고야 → 게로 자세히 보기' })
      .closest('li')!;
    expect(row).toHaveTextContent('예약 완료');
    expect(row).toHaveTextContent('11:29 도착');
  });

  it('does not call a round trip flight’s return time its arrival (#660)', async () => {
    stubApi();
    const user = userEvent.setup();
    const flight: Trip = {
      ...train,
      bookings: [
        ...(train.bookings ?? []),
        {
          id: 'flight',
          kind: 'flight',
          title: '트리니티항공 인천 ↔ 나고야 왕복',
          what: '항공권',
          from: '2027-01-12',
          to: '2027-01-16',
          fromTime: '08:00',
          toTime: '10:55',
        },
      ],
      days: train.days.map((d, i) =>
        i === 0
          ? {
              ...d,
              plan: [
                { time: '08:00', title: '인천 → 나고야', booking: 'flight', kind: 'flight' },
                ...d.plan,
              ],
            }
          : d,
      ),
    };
    show('2026-12-03', flight);
    await openTrip(user);
    const list = screen.getByRole('list', { name: '이 날 일정' });
    const row = within(list)
      .getByRole('button', { name: '인천 → 나고야 자세히 보기' })
      .closest('li')!;
    expect(row).toHaveTextContent('예약 완료');
    expect(row).not.toHaveTextContent('10:55');
    expect(row).not.toHaveTextContent('도착');
    // A same-day train keeps its arrival.
    const ride = within(list)
      .getByRole('button', { name: '특급 히다 5호 나고야 → 게로 자세히 보기' })
      .closest('li')!;
    expect(ride).toHaveTextContent('11:29 도착');
  });

  it('opens a ride with the facts to check then: fare, how to ride, official link, blog reviews', async () => {
    stubApi();
    const user = userEvent.setup();
    const ride: Trip = {
      ...train,
      days: train.days.map((d, i) =>
        i === 0
          ? {
              ...d,
              plan: [
                ...d.plan,
                {
                  time: '10:00',
                  title: '주부공항 → 나고야역 · 메이테츠 μSKY',
                  kind: 'train',
                  facts: [
                    { label: '요금', text: '1인 1,430엔 (운임 980엔 + 뮤티켓 450엔)' },
                    { label: '타는 법', text: '공항 액세스 플라자에서 메이테츠 역으로' },
                  ],
                  links: [
                    { label: '메이테츠 공식 (한국어)', url: 'https://www.meitetsu.co.jp/kor/' },
                  ],
                  blog: '뮤스카이 타는법',
                },
              ],
            }
          : d,
      ),
    };
    show('2026-12-03', ride);
    await openTrip(user);
    await user.click(
      screen.getByRole('button', { name: '주부공항 → 나고야역 · 메이테츠 μSKY 자세히 보기' }),
    );
    const sheet = await screen.findByRole('article', {
      name: '주부공항 → 나고야역 · 메이테츠 μSKY',
    });
    const facts = within(sheet).getByRole('region', { name: '알아 둘 것' });
    expect(facts).toHaveTextContent('요금');
    expect(facts).toHaveTextContent('1,430엔');
    expect(within(sheet).getByRole('link', { name: '메이테츠 공식 (한국어)' })).toHaveAttribute(
      'href',
      'https://www.meitetsu.co.jp/kor/',
    );
    expect(within(sheet).getByRole('link', { name: '블로그 후기' }).getAttribute('href')).toContain(
      encodeURIComponent('뮤스카이 타는법'),
    );
  });

  describe('공통 예약 카드 (#567, 사용자 2026-12-17 "숙소 누르면 그냥 체크인이라고만 뜨지")', () => {
    const stayDay: Trip = {
      ...train,
      days: train.days.map((d, i) =>
        i === 0
          ? {
              ...d,
              plan: [
                ...d.plan,
                { time: '15:00', title: '아파 호텔 체크인', kind: 'stay', booking: 'apa' },
              ],
            }
          : d,
      ),
    };
    const saved: Entry = {
      id: 'b1',
      kind: 'link',
      scope: 'booking:nagoya',
      title: '아파 호텔 나고야에키마에',
      body: '날짜 2027-01-12~2027-01-14\n예약번호 7788123',
      url: 'https://www.agoda.com/my-booking',
      time: '',
    };

    it('opens a hotel stop as the same booking card as 예약: number I saved, my link, dates', async () => {
      stubApi({ entries: [saved] });
      const user = userEvent.setup();
      show('2026-12-03', stayDay);
      await openTrip(user);
      await user.click(await screen.findByRole('button', { name: '아파 호텔 체크인 자세히 보기' }));
      const card = await screen.findByRole('article', { name: '아파 호텔 나고야에키마에 예약' });
      expect(card).toHaveTextContent('✓ 예약 완료');
      // 체크인 → 체크아웃 크게, 몇 박인지 (#576)
      expect(card).toHaveTextContent('1/12(화) 체크인');
      expect(card).toHaveTextContent('1/14(목) 체크아웃');
      expect(card).toHaveTextContent('2박');
      expect(within(card).getByRole('button', { name: /예약번호 7788123/ })).toBeInTheDocument();
      expect(within(card).getByRole('link', { name: '예약 보기' })).toHaveAttribute(
        'href',
        'https://www.agoda.com/my-booking',
      );
    });

    it('opens any line of 이날 예약한 것 as its booking card, flights too', async () => {
      stubApi({ entries: [saved] });
      const user = userEvent.setup();
      show('2026-12-03', stayDay);
      await openTrip(user);
      const today = await screen.findByRole('region', { name: '오늘 예약한 것' });
      await user.click(within(today).getByRole('button', { name: /트리니티항공/ }));
      const flight = await screen.findByRole('article', {
        name: '트리니티항공 인천 ↔ 나고야 왕복 예약',
      });
      expect(flight).toHaveTextContent('✓ 예약 완료');
      expect(within(flight).getByRole('button', { name: /예약번호·링크/ })).toBeInTheDocument();
      await user.click(within(today).getByRole('button', { name: /아파 호텔/ }));
      expect(
        await screen.findByRole('article', { name: '아파 호텔 나고야에키마에 예약' }),
      ).toHaveTextContent('7788123');
    });
  });

  it('marks a booking made on the other account in 이날 예약한 것 (#576, 사용자 2026-12-17)', async () => {
    stubApi();
    show('2026-12-03', {
      ...train,
      bookings: train.bookings!.map((b) =>
        b.id === 'hida-5' ? { ...b, site: '아고다', account: { other: true } } : b,
      ),
    });
    await openTrip(userEvent.setup());
    const today = await screen.findByRole('region', { name: '오늘 예약한 것' });
    expect(within(today).getByRole('button', { name: /특급 히다 5호/ })).toHaveTextContent(
      '다른 계정',
    );
  });

  it('opens the train stop as a ticket: route, seat, steps, links — not a wall of text', async () => {
    stubApi();
    const user = userEvent.setup();
    show('2026-12-03', train);
    await openTrip(user);
    await user.click(
      screen.getByRole('button', { name: '특급 히다 5호 나고야 → 게로 자세히 보기' }),
    );
    const sheet = await screen.findByRole('article', { name: '특급 히다 5호 나고야 → 게로' });
    const ticket = within(sheet).getByRole('region', { name: '예약한 표' });
    expect(ticket).toHaveTextContent('✓ 예약 완료');
    expect(ticket).toHaveTextContent('09:39');
    expect(ticket).toHaveTextContent('11:29');
    expect(ticket).toHaveTextContent('1시간 50분');
    expect(within(ticket).getByText('6호차 7번 A·B석')).toBeInTheDocument();
    expect(
      within(within(sheet).getByRole('list', { name: '당일 순서' })).getAllByRole('listitem'),
    ).toHaveLength(2);
    expect(within(sheet).getByRole('link', { name: '예약 확인·변경·환불' })).toBeInTheDocument();
    expect(sheet).toHaveTextContent('왼쪽 창가(A)가 강 쪽');
    expect(ticket).not.toHaveTextContent('집합');
    // the map says where, not the train's title again
    expect(within(sheet).getByText('📍 나고야역')).toBeInTheDocument();
  });

  it('shows the day-of steps and links on the card, the link in 메모, and the real amount in 지출', async () => {
    const db = stubApi();
    void db;
    const user = userEvent.setup();
    show('2026-12-03', train);
    await openTrip(user);
    await goTo(user, '예약');
    const card = screen.getByRole('article', { name: '특급 히다 5호 나고야 → 게로 예약' });
    expect(card).toHaveTextContent('🚄');
    expect(card).toHaveTextContent('6호차 7번 A·B석');
    const steps = within(card).getByRole('list', { name: '당일 순서' });
    expect(
      within(steps)
        .getAllByRole('listitem')
        .map((l) => l.textContent),
    ).toEqual(['개찰구 밖 지정석 발매기로 가요', '결제한 카드를 넣고 인증번호 4자리']);
    expect(within(card).getByRole('link', { name: '예약 확인·변경·환불' })).toHaveAttribute(
      'href',
      'https://e5489.jr-odekake.net/x',
    );

    await goTo(user, '메모');
    const links = screen.getByRole('region', { name: '예약 링크' });
    expect(within(links).getByRole('link', { name: /예약 확인·변경·환불/ })).toHaveAttribute(
      'href',
      'https://e5489.jr-odekake.net/x',
    );

    await goTo(user, '지출');
    const pre = screen.getByRole('region', { name: '미리 낸 돈' });
    const row = within(pre).getByText('기차 (갈 때)').closest('li')!;
    expect(row).toHaveTextContent('¥9,880');
    expect(row).toHaveTextContent('결제 9,000엔 + 자유석 표 환불 수수료 880엔');
    expect(row).not.toHaveTextContent('예상');
  });

  it('lists card payments made before the trip in the 지출 history, by the day they were paid (#539)', async () => {
    stubApi({
      entries: [
        {
          id: 'a1',
          kind: 'spend',
          scope: 'trip',
          title: '숙소 (첫 2박) · 아파 호텔 나고야에키마에',
          body: '35133',
          url: '',
          time: '',
          rating: 0,
          created_at: '2026-12-14T02:28:28.699Z',
        },
      ],
    });
    show('2026-12-16', train);
    const user = userEvent.setup();
    await openTrip(user);
    await goTo(user, '지출');
    const log = screen.getByRole('region', { name: '지출' });
    expect(log).not.toHaveTextContent('적은 지출이 날짜별로 여기 쌓여요');
    const paid = within(log).getByRole('list', { name: '여행 전 결제' });
    const rows = within(paid).getAllByRole('listitem');
    // Newest first: the train (12/15), the hotel I typed (12/14), then the flight (only an estimate, no day).
    expect(rows[0]).toHaveTextContent('12월 15일');
    expect(rows[0]).toHaveTextContent('기차 (갈 때)');
    expect(rows[0]).toHaveTextContent('¥9,880');
    expect(rows[1]).toHaveTextContent('12월 14일');
    expect(rows[1]).toHaveTextContent('숙소 (첫 2박)');
    expect(rows[1]).toHaveTextContent('¥35,133');
    expect(rows[2]).toHaveTextContent('항공권');
    expect(rows[2]).toHaveTextContent('예상');
  });

  it('counts a booking I also wrote myself once, with my amount, and lists every amount (#737)', async () => {
    const entry = (id: string, title: string, body: string, scope = 'trip') => ({
      id,
      kind: scope === 'trip' ? 'spend' : 'link',
      scope,
      title,
      body,
      url: scope === 'trip' ? '' : 'https://example.com/mine',
      time: '',
      rating: 0,
      created_at: '2026-12-18T07:49:47.610Z',
    });
    stubApi({
      entries: [
        entry('l1', '시라카와고 버스투어', '', 'booking:other'),
        entry('s1', '시라카와고 버스투어', '₩100500'),
        entry('s2', '항공권', '₩790000'),
        entry('s3', '항공 수하물', '₩50000'),
      ],
    });
    const known = train.bookings ?? [];
    const tour = {
      id: 'tour',
      kind: 'tour' as const,
      title: '시라카와고 & 히다 다카야마 버스투어',
      what: '버스투어',
      from: '2027-01-13',
      to: '2027-01-13',
      estimate: { krw: 90264, basis: '상품 페이지' },
    };
    const flight = known.filter((b) => b.kind === 'flight');
    show('2026-12-23', { ...train, bookings: [...flight, tour] });
    const user = userEvent.setup();
    await openTrip(user);
    await goTo(user, '예약');
    const cards = screen.getAllByRole('article', { name: /버스투어/ });
    expect(cards).toHaveLength(1);
    expect(cards[0]).toHaveTextContent('결제 완료 · 100,500원');
    expect(within(cards[0]!).getByRole('link', { name: '예약 보기' })).toHaveAttribute(
      'href',
      'https://example.com/mine',
    );
    expect(screen.getByRole('article', { name: /항공/ })).toHaveTextContent('790,000원');

    await goTo(user, '지출');
    const pre = screen.getByRole('region', { name: '미리 낸 돈' });
    expect(within(pre).getAllByText('버스투어')).toHaveLength(1);
    expect(pre).toHaveTextContent('항공 수하물');
    const whole = screen.getByRole('region', { name: '여행 전체 지출' });
    expect(whole).toHaveTextContent('940,500원');
    expect(whole).not.toHaveTextContent('예상');
  });
});
