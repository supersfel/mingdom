import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { Bun } from './Bun.tsx';

afterEach(cleanup);

const marks = (el: Element) => ({
  smoke: el.querySelectorAll('.bun__smoke').length,
  cracks: el.querySelectorAll('.bun__cracks').length,
  drips: el.querySelectorAll('.bun__drip').length,
  dent: el.querySelectorAll('.bun__dent').length,
  spots: el.querySelectorAll('.bun__char').length,
});

describe('mistakes show in the drawing itself', () => {
  it('a burnt bread is cracked and smoking', () => {
    const { container } = render(<Bun look="burnt" />);
    expect(marks(container)).toMatchObject({ smoke: 1, cracks: 1, drips: 0, dent: 0 });
  });

  it('a raw bread is pale with batter running down', () => {
    const { container } = render(<Bun look="raw" />);
    expect(marks(container)).toMatchObject({ smoke: 0, drips: 1 });
  });

  it('an overdone bread has dark scorch spots', () => {
    const { container } = render(<Bun look="overdone" />);
    expect(marks(container).spots).toBe(1);
  });

  it('a hollow bread is sunken in the middle', () => {
    const { container } = render(<Bun look="perfect" hollow />);
    expect(marks(container).dent).toBe(1);
  });

  it('a good bread has none of these', () => {
    const { container } = render(<Bun look="perfect" />);
    expect(marks(container)).toEqual({ smoke: 0, cracks: 0, drips: 0, dent: 0, spots: 0 });
  });
});
