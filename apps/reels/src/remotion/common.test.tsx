import { isValidElement, type CSSProperties, type ReactElement, type ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Marked } from './common.tsx';

// fonts.ts loads woff2 files on import, which only works inside Remotion.
vi.mock('./fonts.ts', () => ({ FONT: 'Pretendard' }));

type Span = ReactElement<{ style: CSSProperties; children: ReactNode }>;

/** The highlight <span> that Marked renders, if any. */
function markSpan(node: ReactNode): Span | undefined {
  if (!isValidElement<{ children?: ReactNode }>(node)) return undefined;
  if (node.type === 'span') return node as Span;
  const kids = node.props.children;
  for (const kid of Array.isArray(kids) ? kids : [kids]) {
    const found = markSpan(kid as ReactNode);
    if (found) return found;
  }
  return undefined;
}

describe('Marked (#595)', () => {
  it('keeps a highlight with a space on one line', () => {
    const span = markSpan(Marked({ text: '붕어빵 한 개에 천 원?', mark: '천 원' }));
    expect(span?.props.children).toBe('천 원');
    expect(span?.props.style.whiteSpace).toBe('nowrap');
  });

  it('keeps nowrap when a custom highlighter style is given', () => {
    const span = markSpan(
      Marked({ text: '오늘 천 원 아꼈어요', mark: '천 원', markStyle: { background: '#000' } }),
    );
    expect(span?.props.style).toMatchObject({ background: '#000', whiteSpace: 'nowrap' });
  });

  it('renders plain text when the highlight is missing', () => {
    expect(markSpan(Marked({ text: '그냥 글', mark: '없음' }))).toBeUndefined();
  });
});
