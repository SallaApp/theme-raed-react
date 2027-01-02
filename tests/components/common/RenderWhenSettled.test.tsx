import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RenderWhenSettled } from '../../../app/components/common/RenderWhenSettled';

const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms));
let top = 0;

beforeEach(() => {
  vi.useFakeTimers();
  top = 600;
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    return { top: this.hasAttribute('data-settling') ? top : 0 } as DOMRect;
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const page = (above?: React.ReactNode, below?: React.ReactNode) => (
  <main>
    {above}
    <RenderWhenSettled>
      <p>similar</p>
    </RenderWhenSettled>
    {below}
  </main>
);

describe('RenderWhenSettled', () => {
  it('shows the section once nothing above it moves', () => {
    const { container } = render(page());
    expect(container.textContent).toBe('');
    advance(700);
    expect(container.textContent).toBe('similar');
    expect(container.querySelector('[data-settling]')).toBeNull();
  });

  it('waits again each time the page above changes height', () => {
    const { container } = render(page());
    advance(300);
    top = 1060;
    advance(300);
    expect(container.textContent).toBe('');
    advance(500);
    expect(container.textContent).toBe('similar');
  });

  it('waits while a part above is loading, but never longer than the limit', () => {
    const { container } = render(page(<div className="s-bought-together-skeleton" />));
    advance(3500);
    expect(container.textContent).toBe('');
    advance(700);
    expect(container.textContent).toBe('similar');
  });

  it('does not wait for a part below it', () => {
    const { container } = render(page(null, <div className="s-bought-together-skeleton" />));
    advance(700);
    expect(container.textContent).toBe('similar');
  });

  it('shows two waiting sections one after the other', () => {
    const { container } = render(
      <main>
        <RenderWhenSettled>
          <p>reviews</p>
        </RenderWhenSettled>
        <RenderWhenSettled>
          <p>similar</p>
        </RenderWhenSettled>
      </main>
    );
    advance(600);
    expect(container.textContent).toBe('reviews');
    advance(200);
    expect(container.textContent).toBe('reviews');
    advance(400);
    expect(container.textContent).toBe('reviewssimilar');
  });

  it.each(['salla-comments', 'salla-reviews-summary'])(
    'waits for %s to load, then for the quiet period',
    (tag) => {
      const Widget = tag as 'div';
      const { container } = render(page(<Widget />));
      advance(2000);
      expect(container.textContent).toBe('');
      container.querySelector(tag)?.classList.add('hydrated');
      advance(300);
      expect(container.textContent).toBe('');
      advance(300);
      expect(container.textContent).toBe('similar');
    }
  );

  it('stops checking when the page is left', () => {
    const { unmount } = render(page());
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
