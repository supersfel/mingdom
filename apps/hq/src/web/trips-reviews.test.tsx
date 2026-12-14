// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { PLACES } from '@mingdom/trips';
import { PlaceReviews } from './trips-reviews.tsx';

afterEach(cleanup);

describe('PlaceReviews (#162)', () => {
  it('shows what visitors liked and warn about, with sources and the date read', () => {
    const place = PLACES.find((p) => p.id === 'horaiken')!;
    render(<PlaceReviews place={place} />);
    const box = screen.getByRole('region', { name: '다녀온 사람들 후기 요약' });
    expect(box.textContent).toContain('좋았다는 말');
    expect(box.textContent).toContain('아쉽다는 말');
    expect(box.textContent).toContain(`${place.reviews!.checked} 읽음`);
    const links = box.querySelectorAll('a');
    expect(links.length).toBe(place.reviews!.sources.length);
    for (const a of links) expect(a.getAttribute('rel')).toBe('noreferrer');
  });

  it('renders nothing for a place without a summary yet', () => {
    const { reviews: _omit, ...place } = PLACES.find((p) => p.id === 'horaiken')!;
    const { container } = render(<PlaceReviews place={place} />);
    expect(container.textContent).toBe('');
  });
});
