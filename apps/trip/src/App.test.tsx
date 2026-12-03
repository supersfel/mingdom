import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { App } from './App.tsx';

beforeEach(() => localStorage.clear());

describe('trip app', () => {
  it('counts down before the trip and opens on day 1', () => {
    render(<App today="2026-12-03" />);
    expect(screen.getByText('D-40')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /나고야 도착/ })).toBeInTheDocument();
    expect(screen.getByText('인천 → 나고야(주부 국제공항)')).toBeInTheDocument();
  });

  it('opens on today during the trip', () => {
    render(<App today="2027-01-14" />);
    expect(screen.getByText('여행 3일째')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /게로 온천 1박/ })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /^3일/ })).toHaveAttribute('aria-selected', 'true');
  });

  it('switches days with the tabs', () => {
    render(<App today="2026-12-03" />);
    fireEvent.click(screen.getByRole('tab', { name: /^4일/ }));
    expect(screen.getByText('노리타케의 숲 & 이온몰 노리타케 가든')).toBeInTheDocument();
  });

  it('filters swap options by situation', () => {
    render(<App today="2026-12-03" />);
    fireEvent.click(screen.getByRole('tab', { name: /^3일/ }));
    const options = screen.getByRole('region', { name: '갈아탈 옵션' });
    expect(within(options).getAllByRole('article')).toHaveLength(3);

    fireEvent.click(within(options).getByRole('button', { name: '추워서 실내로' }));
    expect(within(options).getAllByRole('article')).toHaveLength(1);
    expect(within(options).getByText(/송영버스/)).toBeInTheDocument();

    fireEvent.click(within(options).getByRole('button', { name: '추워서 실내로' }));
    expect(within(options).getAllByRole('article')).toHaveLength(3);
  });

  it('says when no option fits the situation', () => {
    render(<App today="2026-12-03" />);
    fireEvent.click(screen.getByRole('tab', { name: /^3일/ }));
    fireEvent.click(screen.getByRole('button', { name: '쇼핑' }));
    expect(screen.getByText(/이날은 맞는 옵션이 없어요/)).toBeInTheDocument();
  });

  it('tells fixed plans from course candidates', () => {
    render(<App today="2026-12-03" />);
    expect(screen.getByText('확정')).toBeInTheDocument();
    expect(screen.getByText(/코스 후보 · 아직 정하는 중/)).toBeInTheDocument();
  });

  it('opens places on Google Maps in a new tab', () => {
    render(<App today="2026-12-03" />);
    const link = screen.getByRole('link', { name: /킨샤치 요코초.*지도/ });
    expect(link.getAttribute('href')).toMatch(
      /^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=/,
    );
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('remembers the theme choice', () => {
    render(<App today="2026-12-03" />);
    fireEvent.click(screen.getByRole('button', { name: /화면 테마/ }));
    expect(localStorage.getItem('trip-theme')).toBe('light');
  });
});
