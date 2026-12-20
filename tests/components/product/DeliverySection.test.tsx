import { describe, expect, it, vi, afterEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import {
  DeliverySection,
  freeShippingProgress,
} from '../../../app/components/product/sections/DeliverySection';

let shipping: Record<string, unknown> | undefined;
vi.mock('@salla.sa/twilight-theme-engine/i18n', () => ({ useTranslation: () => ({ t: (k: string) => k }) }));
vi.mock('@salla.sa/twilight-theme-engine/providers', () => ({
  useTwilight: () => ({ store: { shipping } }),
}));
vi.mock('../../../app/components/product/PriceAmount', () => ({
  PriceAmount: ({ amount }: { amount: unknown }) => <>{String(amount)}</>,
}));

const product = { id: 7, price: 40, sale_price: null, is_require_shipping: true, currency: 'SAR' } as never;
const mount = (p = product) => render(<DeliverySection {...({ product: p } as never)} />);

function stubCart(minimum?: number) {
  const dispatch = vi.fn();
  vi.stubGlobal('salla', {
    onReady: () => Promise.resolve(),
    event: { dispatch },
    api: { cart: { details: () => Promise.resolve({ data: { cart: { free_shipping_bar: minimum ? { minimum_amount: minimum } : null } } }) } },
  });
  return dispatch;
}
afterEach(() => { vi.unstubAllGlobals(); shipping = undefined; });

describe('freeShippingProgress', () => {
  it('is free at or above the minimum, else shows what is left', () => {
    expect(freeShippingProgress(50, 2, 100)).toEqual({ isFree: true, remaining: 0, percent: 100 });
    expect(freeShippingProgress(40, 1, 100)).toEqual({ isFree: false, remaining: 60, percent: 40 });
  });
});

describe('DeliverySection', () => {
  it('renders nothing for a product that needs no shipping and has no free-shipping minimum', async () => {
    const dispatch = stubCart();
    const { container } = mount({ ...(product as object), is_require_shipping: false } as never);
    await Promise.resolve();
    expect(container.innerHTML).toBe('');
    expect(dispatch).not.toHaveBeenCalled();
  });

  it('falls back to the business-days range for a shippable product when the store sends no date', async () => {
    stubCart();
    mount();
    expect((await screen.findByTestId('pdp-delivery-eta')).textContent).toBe('pages.products.delivery_estimate_range');
  });

  it("shows the store's own delivery text instead of the range when it sends one", async () => {
    stubCart();
    shipping = { express_delivery_promise: 'Tomorrow' };
    mount();
    expect((await screen.findByTestId('pdp-delivery-eta')).textContent).toBe('Tomorrow');
  });

  it('shows the add-more message and progress, then flips to free when quantity reaches the minimum', async () => {
    const dispatch = stubCart(100);
    mount();
    const bar = await screen.findByTestId('pdp-delivery-progress');
    expect(bar.style.width).toBe('40%');
    expect(screen.getByTestId('pdp-delivery-free-shipping').textContent).toContain('60');
    await waitFor(() => expect(dispatch).toHaveBeenCalledWith('delivery_info_viewed', { product_id: 7 }));
    const qty = document.createElement('input');
    qty.name = 'quantity';
    document.body.appendChild(qty);
    qty.value = '3';
    fireEvent.change(qty);
    await waitFor(() => expect(screen.getByTestId('pdp-delivery-free-shipping').textContent).toBe('pages.products.free_shipping_over 100'));
    qty.remove();
  });

  it('shows the store delivery promise when it is text', () => {
    stubCart();
    shipping = { express_delivery_promise: 'Arrives in 2–5 business days' };
    mount();
    expect(screen.getByTestId('pdp-delivery-eta').textContent).toContain('Arrives in 2–5 business days');
  });

  it('skips free shipping for products that need no shipping', async () => {
    stubCart(100);
    const { container } = mount({ ...(product as object), is_require_shipping: false } as never);
    await Promise.resolve();
    expect(container.innerHTML).toBe('');
  });
});
