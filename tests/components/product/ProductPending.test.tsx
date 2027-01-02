import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import { ProductPending } from '../../../app/components/product/ProductPending';

const settings = vi.hoisted<Record<string, unknown>>(() => ({}));

vi.mock('@salla.sa/twilight-theme-engine/providers', () => ({
  useTwilight: () => ({ theme: { settings } }),
}));
vi.mock('@salla.sa/twilight-theme-engine/skeleton', () => ({
  ProductPendingPreview: () => <p>preview</p>,
}));

const tapped = vi.hoisted(() => ({ url: undefined as string | undefined }));
vi.mock('@tanstack/react-router', () => ({ useParams: () => ({ id: '42' }) }));
vi.mock('../../../app/lib/tappedCardImage', () => ({
  tappedCardImage: (id: string) => (id === '42' ? tapped.url : undefined),
}));

const scrollTo = vi.fn();

beforeEach(() => {
  for (const key of Object.keys(settings)) delete settings[key];
  tapped.url = undefined;
  scrollTo.mockClear();
  window.scrollTo = scrollTo;
  window.location.hash = '';
});

const screen = () => render(<ProductPending />).container.firstElementChild as HTMLElement;

describe('ProductPending', () => {
  it("shows the engine's preview from the top of the page, not at the last page's scroll", () => {
    expect(screen().textContent).toBe('preview');
    expect(scrollTo).toHaveBeenCalledExactlyOnceWith({ top: 0, left: 0, behavior: 'instant' });
  });

  it('leaves the scroll to the router for a link to a part of the page', () => {
    window.location.hash = '#reviews';
    screen();
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('fits the image as the gallery will', () => {
    expect(screen().style.getPropertyValue('--product-image-fit')).toBe('contain');
    settings.slider_background_size = [{ value: 'cover' }];
    expect(screen().style.getPropertyValue('--product-image-fit')).toBe('cover');
  });

  it("shows the tapped card's photo at once, and the grey box without one", () => {
    expect(screen().classList.contains('product-pending--card-image')).toBe(false);
    tapped.url = 'https://cdn.test/width=450/a.jpg';
    const el = screen();
    expect(el.classList.contains('product-pending--card-image')).toBe(true);
    expect(el.style.getPropertyValue('--product-card-image')).toContain(tapped.url);
  });

  it('keeps no room for the breadcrumb when the store hides it', () => {
    expect(screen().classList.contains('product-pending--no-trail')).toBe(false);
    settings.product_show_breadcrumbs = false;
    expect(screen().classList.contains('product-pending--no-trail')).toBe(true);
  });
});
