import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import type { Product } from '@salla.sa/twilight-theme-engine/types';
import { AddToCartForm } from '../../app/components/product/AddToCartForm';
import { DesktopStickyBar } from '../../app/components/product/sections/DesktopStickyBar';

vi.mock('@salla.sa/twilight-theme-engine/i18n', () => ({
  useTranslation: () => ({ locale: 'en', t: (key: string) => key }),
}));
vi.mock('@salla.sa/twilight-theme-engine/providers', () => ({
  useTwilight: () => ({ store: { settings: {} } }),
}));

const product = {
  id: 7,
  name: 'Product',
  price: 500,
  regular_price: 500,
  sale_price: 400,
  is_on_sale: true,
  currency: 'SAR',
  status: 'sale',
  type: 'product',
  options: [],
} as unknown as Product;

const dispatch = vi.fn();
const stubSdk = () => {
  window.salla = { event: { dispatch }, onReady: () => Promise.resolve() } as never;
};
const phone = (matches: boolean) => {
  window.matchMedia = vi.fn(() => ({ matches })) as never;
};
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

// jsdom has none; report everything visible so the deferred wrappers mount their elements.
window.IntersectionObserver = class {
  constructor(private cb: IntersectionObserverCallback) {}
  observe(target: Element) {
    this.cb(
      [{ isIntersecting: true, intersectionRatio: 1, target } as IntersectionObserverEntry],
      this as unknown as IntersectionObserver
    );
  }
  unobserve() {}
  disconnect() {}
} as unknown as typeof IntersectionObserver;

afterEach(() => {
  cleanup();
  dispatch.mockReset();
});

describe('sticky_atc_tapped', () => {
  it('is sent by the desktop bar with the sale price', async () => {
    stubSdk();
    const { getByRole } = render(
      <DesktopStickyBar product={product} enabled pageRef={{ current: null }} />
    );
    fireEvent.click(getByRole('button', { hidden: true }));
    await waitFor(() =>
      expect(dispatch).toHaveBeenCalledWith('sticky_atc_tapped', {
        product_id: 7,
        device: 'desktop',
        price: 400,
        currency: expect.any(String),
      })
    );
  });

  const tapFormButton = (isPhone: boolean, sticky: boolean, redesign = true) => {
    phone(isPhone);
    const { container } = render(
      <AddToCartForm product={product} stickyAddToCart={sticky} optionButtons={redesign} />
    );
    stubSdk();
    const button = container.querySelector('salla-add-product-button');
    expect(button).not.toBeNull();
    fireEvent.click(button!);
  };

  it('is sent by the phone sticky bar', async () => {
    tapFormButton(true, true);
    await waitFor(() =>
      expect(dispatch).toHaveBeenCalledWith(
        'sticky_atc_tapped',
        expect.objectContaining({ device: 'mobile', price: 400 })
      )
    );
  });

  it.each([
    ['on desktop, where the form button is inline', false, true, true],
    ['when the sticky bar is off', true, false, true],
    ['in the classic layout', true, true, false],
  ])('is not sent %s', async (_name, isPhone, sticky, redesign) => {
    tapFormButton(isPhone, sticky, redesign);
    await flush();
    expect(dispatch).not.toHaveBeenCalledWith('sticky_atc_tapped', expect.anything());
  });
});

describe('the add to cart form in the classic layout', () => {
  const draw = (redesign: boolean) => {
    stubSdk();
    return render(<AddToCartForm product={product} optionButtons={redesign} />).container;
  };

  it('draws the quantity label in the sections layout', () => {
    expect(draw(true).querySelector('.pdp-quantity-label')).not.toBeNull();
  });

  it('draws no quantity label, as before', () => {
    expect(draw(false).querySelector('.pdp-quantity-label')).toBeNull();
  });
});
