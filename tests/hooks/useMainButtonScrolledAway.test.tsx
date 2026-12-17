import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useMainButtonScrolledAway } from '../../app/components/product/sections/DesktopStickyBar';

const observed: Element[] = [];
let notify: IntersectionObserverCallback;
let options: IntersectionObserverInit | undefined;

class FakeIntersectionObserver {
  constructor(callback: IntersectionObserverCallback, init?: IntersectionObserverInit) {
    notify = callback;
    options = init;
  }
  observe(el: Element) {
    observed.push(el);
  }
  disconnect() {}
}

afterEach(() => {
  observed.length = 0;
  vi.unstubAllGlobals();
});

describe('useMainButtonScrolledAway', () => {
  it('watches a button that shows up after mount', async () => {
    vi.stubGlobal('IntersectionObserver', FakeIntersectionObserver);
    const page = document.createElement('div');
    page.innerHTML = '<form class="product-form"></form>';
    const { result } = renderHook(() => useMainButtonScrolledAway({ current: page }, true));
    expect(observed).toEqual([]);
    // A button below the screen counts as in view, so jumping past it is reported.
    expect(options?.rootMargin).toBe('0px 0px 100000% 0px');

    const button = document.createElement('salla-add-product-button');
    page.querySelector('form')!.append(button);
    await waitFor(() => expect(observed).toEqual([button]));

    act(() =>
      notify(
        [{ isIntersecting: false, boundingClientRect: { top: -10 } } as IntersectionObserverEntry],
        {} as IntersectionObserver
      )
    );
    expect(result.current).toBe(true);
  });
});
