// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LazyMotion, domAnimation } from 'motion/react';
import type { Trip } from '@mingdom/trips';
import { TripsView } from './trips.tsx';

afterEach(cleanup);

const trip: Trip = {
  id: 'test-trip',
  emoji: '🗻',
  title: '테스트 여행',
  subtitle: '두 곳 2박 3일',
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
      plan: [{ time: '10:00', title: '시장', map: 'Market' }],
    },
  ],
};

function show(today = '2026-12-03') {
  render(
    <LazyMotion features={domAnimation}>
      <TripsView trips={[trip]} today={today} header={<h1>여행</h1>} />
    </LazyMotion>,
  );
}

const openTrip = async (user: ReturnType<typeof userEvent.setup>) =>
  user.click(screen.getByRole('button', { name: /테스트 여행/ }));
const panel = () => screen.getByRole('region', { name: '갈아탈 옵션' });
const map = () => screen.getByTitle(/지도$/);

describe('trips tab', () => {
  it('lists trips with their dates and countdown', () => {
    show();
    const card = screen.getByRole('button', { name: /테스트 여행/ });
    expect(card).toHaveTextContent('1월 12일 (화) ~ 1월 13일 (수)');
    expect(card).toHaveTextContent('D-40');
  });

  it('opens on the time slot that has options, with its map inside the app', async () => {
    const user = userEvent.setup();
    show();
    await openTrip(user);

    expect(screen.getByRole('heading', { name: '테스트 여행' })).toBeInTheDocument();
    expect(screen.getByText('확정')).toBeInTheDocument();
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
    await user.click(within(panel()).getByRole('button', { name: /따뜻한 카페 지도에서 보기/ }));
    expect(map()).toHaveAttribute('src', expect.stringContaining('q=Warm%20Cafe'));
    expect(map()).toHaveAttribute('title', '따뜻한 카페 지도');
  });

  it('filters the options by situation', async () => {
    const user = userEvent.setup();
    show();
    await openTrip(user);
    await user.click(within(panel()).getByRole('button', { name: '추워서 실내로' }));
    expect(within(panel()).getAllByRole('article')).toHaveLength(1);
    expect(within(panel()).getByText('따뜻한 카페')).toBeInTheDocument();
  });

  it('switches days and goes back to the list', async () => {
    const user = userEvent.setup();
    show();
    await openTrip(user);
    const days = screen.getByRole('tablist', { name: '여행 날짜' });
    await user.click(within(days).getByRole('tab', { name: /^2일/ }));
    expect(screen.getByText('둘째 날')).toBeInTheDocument();
    expect(map()).toHaveAttribute('src', expect.stringContaining('q=Market'));

    await user.click(screen.getByRole('button', { name: '여행 목록' }));
    expect(screen.getByRole('button', { name: /테스트 여행/ })).toBeInTheDocument();
  });

  it('during a trip, opens on today', async () => {
    const user = userEvent.setup();
    show('2027-01-13');
    expect(screen.getByRole('button', { name: /테스트 여행/ })).toHaveTextContent('여행 2일째');
    await openTrip(user);
    expect(screen.getByText('둘째 날')).toBeInTheDocument();
  });
  describe('candidates', () => {
    const openCandidates = async (user: ReturnType<typeof userEvent.setup>) => {
      show();
      await openTrip(user);
      await user.click(screen.getByRole('tab', { name: '후보' }));
    };
    const card = (name: RegExp) => screen.getByRole('article', { name });

    it('shows each place with hours, sources, and a review search link', async () => {
      const user = userEvent.setup();
      await openCandidates(user);
      const knot = card(/볼더링하우스 노트/);
      expect(knot).toHaveTextContent('14:00–24:00');
      expect(within(knot).getByRole('link', { name: /후기 보기/ })).toHaveAttribute(
        'href',
        expect.stringContaining('search.naver.com'),
      );
      expect(within(knot).getByRole('link', { name: /구글맵/ })).toHaveAttribute(
        'target',
        '_blank',
      );
      expect(within(knot).getByRole('link', { name: '공식' })).toBeInTheDocument();
      expect(knot).toHaveTextContent('2026-12-03 확인');
    });

    it('flags places closed on the selected day, and updates when the day changes', async () => {
      const user = userEvent.setup();
      await openCandidates(user);
      expect(card(/리니어·철도관/)).toHaveTextContent('이날 휴관');
      expect(card(/아쓰타 호라이켄/)).not.toHaveTextContent('이날 휴관');
      await user.click(screen.getByRole('tab', { name: /^2일/ }));
      expect(card(/아쓰타 호라이켄/)).toHaveTextContent('이날 휴관');
      expect(card(/리니어·철도관/)).not.toHaveTextContent('이날 휴관');
    });

    it('filters by area', async () => {
      const user = userEvent.setup();
      await openCandidates(user);
      await user.click(screen.getByRole('button', { name: '게로' }));
      expect(screen.queryByRole('article', { name: /나고야성/ })).not.toBeInTheDocument();
      expect(card(/게로발 온천 박물관/)).toBeInTheDocument();
    });
  });
  describe('course builder', () => {
    beforeEach(() => localStorage.clear());
    const openCourse = async (user: ReturnType<typeof userEvent.setup>) => {
      show();
      await openTrip(user);
      await user.click(screen.getByRole('tab', { name: '후보' }));
    };
    const add = (user: ReturnType<typeof userEvent.setup>, name: string) =>
      user.click(screen.getByRole('button', { name: `${name} 코스에 담기` }));
    const goCourse = (user: ReturnType<typeof userEvent.setup>) =>
      user.click(screen.getByRole('tab', { name: '코스' }));

    it('adds candidates to the selected day and shows them in order', async () => {
      const user = userEvent.setup();
      await openCourse(user);
      await add(user, '나고야성');
      await add(user, '오스 상점가');
      expect(screen.getByRole('button', { name: '나고야성 코스에서 빼기' })).toBeInTheDocument();
      await goCourse(user);
      const items = within(screen.getByRole('list', { name: '코스' })).getAllByRole('listitem');
      expect(items[0]).toHaveTextContent('나고야성');
      expect(items[1]).toHaveTextContent('오스 상점가');
    });

    it('reorders and removes', async () => {
      const user = userEvent.setup();
      await openCourse(user);
      await add(user, '나고야성');
      await add(user, '오스 상점가');
      await goCourse(user);
      await user.click(screen.getByRole('button', { name: '오스 상점가 위로' }));
      const names = () =>
        within(screen.getByRole('list', { name: '코스' }))
          .getAllByRole('listitem')
          .map((li) => li.textContent);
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
      expect(screen.getByRole('button', { name: '나고야성 코스에서 빼기' })).toBeInTheDocument();
    });

    it('says so when the day has no course yet', async () => {
      const user = userEvent.setup();
      await openCourse(user);
      await goCourse(user);
      expect(screen.getByText(/아직 담은 곳이 없어요/)).toBeInTheDocument();
    });
  });
});
