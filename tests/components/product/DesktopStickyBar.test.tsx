import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { act, render } from '@testing-library/react';
import {
  DesktopStickyBar,
  submitProductForm,
} from '../../../app/components/product/sections/DesktopStickyBar';

vi.mock('@salla.sa/twilight-theme-engine/i18n', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock('@salla.sa/twilight-theme-engine/api/client', () => ({
  getActiveCurrency: (currency: string) => currency,
}));
vi.mock('../../../app/components/product/PriceAmount', () => ({
  PriceAmount: ({ amount }: { amount: unknown }) => <>{String(amount)}</>,
}));

const product = {
  id: 7,
  name: 'Mug',
  price: 50,
  sale_price: null,
  regular_price: 50,
  is_on_sale: false,
  is_out_of_stock: false,
  currency: 'SAR',
  add_to_cart_label: 'Add to cart',
  image: { url: 'https://cdn.example/mug.jpg', alt: '' },
};

type ObserverCallback = (entries: Partial<IntersectionObserverEntry>[]) => void;
let observe: ObserverCallback | null = null;

beforeEach(() => {
  observe = null;
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback: ObserverCallback) {
        observe = callback;
      }
      observe() {}
      disconnect() {}
    }
  );
  document.body.innerHTML =
    '<form class="product-form"><salla-add-product-button></salla-add-product-button></form>';
});

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

const bar = (container: HTMLElement) =>
  container.querySelector('[data-testid="pdp-desktop-sticky"]') as HTMLElement;

describe('DesktopStickyBar', () => {
  it('shows only once the main add-to-cart button scrolled up out of view', () => {
    const { container } = render(
      <DesktopStickyBar product={product as never} enabled pageRef={{ current: document.body }} />
    );
    expect(bar(container).classList.contains('is-visible')).toBe(false);

    // Below the viewport, not reached yet: still hidden.
    act(() => observe?.([{ isIntersecting: false, boundingClientRect: { top: 900 } as DOMRect }]));
    expect(bar(container).classList.contains('is-visible')).toBe(false);

    act(() => observe?.([{ isIntersecting: false, boundingClientRect: { top: -40 } as DOMRect }]));
    expect(bar(container).classList.contains('is-visible')).toBe(true);

    act(() => observe?.([{ isIntersecting: true, boundingClientRect: { top: 100 } as DOMRect }]));
    expect(bar(container).classList.contains('is-visible')).toBe(false);
  });

  it('draws nothing when the merchant turned the sticky bar off', () => {
    const { container } = render(
      <DesktopStickyBar
        product={product as never}
        enabled={false}
        pageRef={{ current: document.body }}
      />
    );
    expect(bar(container)).toBeNull();
  });
});

describe('submitProductForm', () => {
  it('submits the page form, so the picked options and quantity go with it', async () => {
    const form = document.querySelector('form') as HTMLFormElement;
    const submit = vi.fn();
    form.requestSubmit = submit;
    await expect(submitProductForm(document.body)).resolves.toBe(true);
    expect(submit).toHaveBeenCalled();
  });

  it('stops at an empty required option, which scrolls to it', async () => {
    const form = document.querySelector('form') as HTMLFormElement;
    const options = document.createElement('salla-product-options') as HTMLElement & {
      validateAndScroll?: () => Promise<boolean>;
    };
    options.validateAndScroll = vi.fn(async () => false);
    form.appendChild(options);
    const submit = vi.fn();
    form.requestSubmit = submit;
    await expect(submitProductForm(document.body)).resolves.toBe(false);
    expect(options.validateAndScroll).toHaveBeenCalled();
    expect(submit).not.toHaveBeenCalled();
  });
});

describe('DesktopStickyBar express buttons', () => {
  const mount = () =>
    render(<DesktopStickyBar product={product as never} enabled pageRef={{ current: document.body }} />);

  it('offers neither when the page has none', () => {
    const { container } = mount();
    expect(container.querySelector('.pdp-desktop-sticky__buy-now')).toBeNull();
    expect(container.querySelector('apple-pay-button')).toBeNull();
  });

  it("mirrors the page's buy now and Apple Pay, and presses the originals", () => {
    document.body.innerHTML = `<form class="product-form"><salla-add-product-button>
      <div class="s-add-product-button-buy-now"><button type="button">Buy now</button></div>
      <apple-pay-button></apple-pay-button></salla-add-product-button></form>`;
    const buyNow = vi.fn();
    const applePay = vi.fn();
    document.querySelector('.s-add-product-button-buy-now button')!.addEventListener('click', buyNow);
    document.querySelector('form apple-pay-button')!.addEventListener('click', applePay);
    const { container } = mount();

    const proxy = container.querySelector<HTMLButtonElement>('.pdp-desktop-sticky__buy-now')!;
    expect(proxy.textContent).toBe('Buy now');
    act(() => proxy.click());
    act(() => container.querySelector<HTMLElement>('apple-pay-button')!.click());
    expect(buyNow).toHaveBeenCalledTimes(1);
    expect(applePay).toHaveBeenCalledTimes(1);
  });
});

describe('DesktopStickyBar mirrors of the form', () => {
  it('shows the form quantity, presses its stepper, and names buy now without its icon', async () => {
    document.body.innerHTML = `<form class="product-form">
      <salla-quantity-input><button type="button" class="s-quantity-input-increase-button"></button><input value="1"></salla-quantity-input>
      <salla-add-product-button><div class="s-add-product-button-buy-now"><button type="button"><svg><title>full-wallet</title></svg> Buy now</button></div></salla-add-product-button>
    </form>`;
    const input = document.querySelector('input') as HTMLInputElement;
    document.querySelector('.s-quantity-input-increase-button')!.addEventListener('click', () => {
      input.value = '2';
      input.dispatchEvent(new Event('change', { bubbles: true }));
    });
    const { container } = render(
      <DesktopStickyBar product={product as never} enabled pageRef={{ current: document.body }} />
    );
    const stepper = container.querySelector('[data-testid="pdp-sticky-quantity"]')!;
    expect(stepper.querySelector('output')?.textContent).toBe('1');
    await act(async () => stepper.querySelector('button')!.click());
    expect(stepper.querySelector('output')?.textContent).toBe('2');
    expect(container.querySelector('.pdp-desktop-sticky__buy-now')?.textContent).toBe('Buy now');
  });
});
