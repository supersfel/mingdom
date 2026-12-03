// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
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
        { time: '13:00', title: '성 구경', kind: 'sight', map: 'Some Castle' },
      ],
      optionsWhen: '일찍 끝나면',
      options: [
        {
          id: 'a',
          label: 'A',
          title: '따뜻한 카페',
          pick: '쉬기',
          detail: '카페',
          map: 'Cafe',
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
    { date: '2027-01-13', title: '둘째 날', plan: [], options: [] },
  ],
};

function show(today = '2026-12-03') {
  render(
    <LazyMotion features={domAnimation}>
      <TripsView trips={[trip]} today={today} header={<h1>여행</h1>} />
    </LazyMotion>,
  );
}

describe('trips tab', () => {
  it('lists trips with their dates and countdown', () => {
    show();
    const card = screen.getByRole('button', { name: /테스트 여행/ });
    expect(card).toHaveTextContent('1월 12일 (화) ~ 1월 13일 (수)');
    expect(card).toHaveTextContent('D-40');
  });

  it('opens a trip: day plan, fixed vs candidate, map links, swap options', async () => {
    const user = userEvent.setup();
    show();
    await user.click(screen.getByRole('button', { name: /테스트 여행/ }));

    expect(screen.getByRole('heading', { name: '테스트 여행' })).toBeInTheDocument();
    expect(screen.getByText('확정')).toBeInTheDocument();
    expect(screen.getByText(/코스 후보/)).toBeInTheDocument();
    const map = screen.getByRole('link', { name: '성 구경 지도 열기' });
    expect(map).toHaveAttribute(
      'href',
      'https://www.google.com/maps/search/?api=1&query=Some%20Castle',
    );
    expect(map).toHaveAttribute('rel', 'noopener noreferrer');

    const options = screen.getByRole('region', { name: '갈아탈 옵션' });
    expect(within(options).getAllByRole('article')).toHaveLength(2);
    await user.click(within(options).getByRole('button', { name: '추워서 실내로' }));
    expect(within(options).getAllByRole('article')).toHaveLength(1);
    expect(within(options).getByText('따뜻한 카페')).toBeInTheDocument();
  });

  it('switches days and goes back to the list', async () => {
    const user = userEvent.setup();
    show();
    await user.click(screen.getByRole('button', { name: /테스트 여행/ }));
    const days = screen.getByRole('tablist', { name: '여행 날짜' });
    await user.click(within(days).getByRole('tab', { name: /^2일/ }));
    expect(screen.getByText('둘째 날')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '여행 목록' }));
    expect(screen.getByRole('button', { name: /테스트 여행/ })).toBeInTheDocument();
  });

  it('during a trip, opens on today', async () => {
    const user = userEvent.setup();
    show('2027-01-13');
    expect(screen.getByRole('button', { name: /테스트 여행/ })).toHaveTextContent('여행 2일째');
    await user.click(screen.getByRole('button', { name: /테스트 여행/ }));
    expect(screen.getByText('둘째 날')).toBeInTheDocument();
  });
});
