import { describe, it, expect, vi, beforeAll, afterEach } from 'vitest';
import { act, render, waitFor, fireEvent } from '@testing-library/react';
import type { ReactNode, Ref } from 'react';
import { renderToString } from 'react-dom/server';
import type { Product } from '@salla.sa/twilight-theme-engine/types';
import { AddToCartForm } from '../../../app/components/product/AddToCartForm';

vi.mock('@salla.sa/twilight-theme-engine/i18n', () => ({
  useTranslation: () => ({
    locale: 'ar',
    t: (_key: string, fallback?: string) => fallback ?? _key,
  }),
}));

vi.mock('@salla.sa/twilight-theme-engine/providers', () => ({
  useTwilight: () => ({ store: { settings: {} } }),
}));

// The real wrapper doesn't put its props on the host in jsdom; expose the status.
vi.mock('@salla.sa/twilight-components-react/add-product-button', () => ({
  SallaAddProductButton: ({
    ref,
    className,
    productStatus,
    children,
  }: {
    ref?: Ref<HTMLElement>;
    className?: string;
    productStatus?: string;
    children?: ReactNode;
  }) => (
    <salla-add-product-button ref={ref} class={className} data-product-status={productStatus}>
      {children}
    </salla-add-product-button>
  ),
}));

// jsdom has no IntersectionObserver; report every element as visible so the
// deferred-hydration wrappers mount the real web-component hosts.
beforeAll(() => {
  class VisibleObserver {
    constructor(private cb: IntersectionObserverCallback) {}
    observe(target: Element) {
      this.cb(
        [{ isIntersecting: true, intersectionRatio: 1, target } as IntersectionObserverEntry],
        this as unknown as IntersectionObserver
      );
    }
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return [];
    }
  }
  window.IntersectionObserver = VisibleObserver as unknown as typeof IntersectionObserver;
});

afterEach(() => {
  delete (window as unknown as { salla?: unknown }).salla;
});

const makeProduct = (overrides: Partial<Product> = {}): Product =>
  ({
    id: 266863684,
    name: 'Product',
    price: 500,
    regular_price: 500,
    sale_price: 0,
    is_on_sale: false,
    status: 'sale',
    type: 'product',
    max_quantity: 163,
    ...overrides,
  }) as Product;

const quantityHost = (container: HTMLElement) =>
  container.querySelector('salla-quantity-input') as HTMLElement | null;

describe('AddToCartForm order fields', () => {
  it.each([
    { type: 'booking', optionForms: 0 },
    { type: 'product', optionForms: 1 },
  ] as const)(
    'renders $optionForms order forms for a $type product',
    async ({ type, optionForms }) => {
      const ready = Promise.resolve();
      (window as unknown as { salla: unknown }).salla = { onReady: () => ready };
      const product = makeProduct({
        type,
        options: [{ id: 1, name: 'Full name', type: 'text', required: true, details: [] }],
      });
      const { container } = render(<AddToCartForm product={product} />);
      await act(() => ready);

      await waitFor(() => expect(container.querySelector('salla-add-product-button')).toBeTruthy());
      expect(container.querySelectorAll('salla-product-options')).toHaveLength(optionForms);
    }
  );
});

describe('AddToCartForm quantity field', () => {
  it('puts name and max on the salla-quantity-input host as attributes', async () => {
    const { container } = render(<AddToCartForm product={makeProduct()} />);

    await waitFor(() => expect(quantityHost(container)).toBeTruthy());
    const host = quantityHost(container)!;
    expect(host.getAttribute('name')).toBe('quantity');
    expect(host.getAttribute('max')).toBe('163');
  });

  it('omits max when the product has no quantity limit', async () => {
    const { container } = render(
      <AddToCartForm product={makeProduct({ max_quantity: undefined })} />
    );

    await waitFor(() => expect(quantityHost(container)).toBeTruthy());
    const host = quantityHost(container)!;
    expect(host.getAttribute('name')).toBe('quantity');
    expect(host.hasAttribute('max')).toBe(false);
  });

  it('sends the quantity with the price request on change', () => {
    const getPrice = vi.fn();
    (window as unknown as { salla: unknown }).salla = { product: { getPrice } };
    const { container } = render(
      <AddToCartForm
        product={makeProduct({ is_hidden_quantity: true })}
        formStartSlot={<input type="text" name="notes" />}
      />
    );

    fireEvent.change(container.querySelector('input[name="notes"]')!, { target: { value: 'x' } });

    expect(getPrice).toHaveBeenCalledTimes(1);
    expect((getPrice.mock.calls[0][0] as FormData).get('quantity')).toBe('1');
  });

  it('skips the price request without focusing an empty required option', () => {
    const getPrice = vi.fn();
    (window as unknown as { salla: unknown }).salla = { product: { getPrice } };
    const { container } = render(
      <AddToCartForm
        product={makeProduct({ is_hidden_quantity: true })}
        formStartSlot={
          <>
            <select required name="options[1]" defaultValue="">
              <option value="">-</option>
              <option value="1">A</option>
            </select>
            <input type="text" name="notes" />
          </>
        }
      />
    );
    const select = container.querySelector('select')!;
    const onInvalid = vi.fn();
    select.addEventListener('invalid', onInvalid);

    fireEvent.change(container.querySelector('input[name="notes"]')!, { target: { value: 'x' } });

    expect(getPrice).not.toHaveBeenCalled();
    expect(onInvalid).not.toHaveBeenCalled();
    expect(document.activeElement).not.toBe(select);
  });

  it('still requests the price while a required file option is not uploaded yet', () => {
    const getPrice = vi.fn();
    (window as unknown as { salla: unknown }).salla = { product: { getPrice } };
    const { container } = render(
      <AddToCartForm
        product={makeProduct({ is_hidden_quantity: true })}
        formStartSlot={
          <>
            <input type="file" required name="options[2]" />
            <input type="text" required name="hidden-options[2]" defaultValue="" />
            <input type="text" name="notes" />
          </>
        }
      />
    );

    fireEvent.change(container.querySelector('input[name="notes"]')!, { target: { value: 'x' } });

    expect(getPrice).toHaveBeenCalledTimes(1);
    expect(container.querySelector('form')!.checkValidity()).toBe(false);
  });

  it('keeps blocking the price request when another required option is empty next to the file option', () => {
    const getPrice = vi.fn();
    (window as unknown as { salla: unknown }).salla = { product: { getPrice } };
    const { container } = render(
      <AddToCartForm
        product={makeProduct({ is_hidden_quantity: true })}
        formStartSlot={
          <>
            <select required name="options[1]" defaultValue="">
              <option value="">-</option>
              <option value="1">A</option>
            </select>
            <input type="file" required name="options[2]" />
            <input type="text" required name="hidden-options[2]" defaultValue="" />
            <input type="text" name="notes" />
          </>
        }
      />
    );

    fireEvent.change(container.querySelector('input[name="notes"]')!, { target: { value: 'x' } });

    expect(getPrice).not.toHaveBeenCalled();
  });

  function renderWithEmptyRequiredOption() {
    const getPrice = vi.fn();
    (window as unknown as { salla: unknown }).salla = { product: { getPrice } };
    const utils = render(
      <AddToCartForm
        product={makeProduct({ is_hidden_quantity: true })}
        formStartSlot={
          <>
            <salla-product-options>
              <select required name="options[1]" defaultValue="">
                <option value="">-</option>
                <option value="1">A</option>
              </select>
            </salla-product-options>
            <salla-quantity-input>
              <input type="number" name="qty-stepper" defaultValue="1" />
            </salla-quantity-input>
            <input type="text" name="notes" />
          </>
        }
      />
    );
    const options = utils.container.querySelector('salla-product-options') as HTMLElement & {
      validateAndScroll: ReturnType<typeof vi.fn>;
    };
    options.validateAndScroll = vi.fn(() => Promise.resolve(false));
    return { ...utils, getPrice, options };
  }

  it('shows the empty required options when the quantity changes, like the add-to-cart button', () => {
    const { container, getPrice, options } = renderWithEmptyRequiredOption();

    fireEvent.change(container.querySelector('input[name="qty-stepper"]')!, {
      target: { value: '2' },
    });

    expect(getPrice).not.toHaveBeenCalled();
    expect(options.validateAndScroll).toHaveBeenCalledOnce();
  });

  it('keeps an option edit silent while another required option is still empty', () => {
    const { container, getPrice, options } = renderWithEmptyRequiredOption();

    fireEvent.change(container.querySelector('input[name="notes"]')!, { target: { value: 'x' } });

    expect(getPrice).not.toHaveBeenCalled();
    expect(options.validateAndScroll).not.toHaveBeenCalled();
  });

  it('posts a hidden quantity of 1 for hidden-quantity products', () => {
    const { container } = render(
      <AddToCartForm product={makeProduct({ is_hidden_quantity: true })} />
    );

    expect(quantityHost(container)).toBeNull();
    const form = container.querySelector('form')!;
    expect(new FormData(form).get('quantity')).toBe('1');
  });
});

describe('AddToCartForm add-to-cart button', () => {
  it('puts width and type on the salla-add-product-button host as attributes', async () => {
    const { container } = render(<AddToCartForm product={makeProduct()} />);

    await waitFor(() => expect(container.querySelector('salla-add-product-button')).toBeTruthy());
    const host = container.querySelector('salla-add-product-button')!;
    expect(host.getAttribute('width')).toBe('wide');
    expect(host.getAttribute('type')).toBe('submit');
  });

  it("spins the add button's own salla-button, not an option's (the map's \"pick location\")", async () => {
    (window as unknown as { salla: unknown }).salla = { form: { onSubmit: vi.fn() } };
    const { container } = render(<AddToCartForm product={makeProduct()} />);
    await waitFor(() => expect(container.querySelector('salla-add-product-button')).toBeTruthy());
    const form = container.querySelector('form')!;

    // An option's button, earlier in the form than the add button.
    const optionButton = Object.assign(document.createElement('salla-button'), { load: vi.fn() });
    form.prepend(optionButton);
    const addButton = Object.assign(document.createElement('salla-button'), { load: vi.fn() });
    container.querySelector('salla-add-product-button')!.appendChild(addButton);

    fireEvent.submit(form);

    expect(addButton.load).toHaveBeenCalled();
    expect(optionButton.load).not.toHaveBeenCalled();
  });
});

describe('AddToCartForm sticky bar when sold out', () => {
  const bar = (container: HTMLElement) => container.querySelector('.sticky-product-bar')!;

  it('marks the bar sold out, so phones show only the out-of-stock label', () => {
    const { container } = render(
      <AddToCartForm product={makeProduct({ is_out_of_stock: true, status: 'out' })} />
    );
    expect(bar(container).classList.contains('sticky-product-bar--sold-out')).toBe(true);
    expect(container.querySelector('.out-of-stock:not(.hidden)')).toBeTruthy();
  });

  it('keeps the "notify me" button for an out-and-notify product', () => {
    const { container } = render(
      <AddToCartForm product={makeProduct({ is_out_of_stock: true, status: 'out-and-notify' })} />
    );
    expect(bar(container).classList.contains('sticky-product-bar--sold-out')).toBe(false);
  });

  // The API sends the raw `status: 'out'` with `notify_availability` (SP-25238).
  it('asks the button for "notify me" when an out product has notify channels', async () => {
    const { container } = render(
      <AddToCartForm
        product={makeProduct({
          is_out_of_stock: true,
          status: 'out',
          notify_availability: { channels: ['email', 'sms'], subscribed: false, options: false },
        })}
      />
    );
    expect(bar(container).classList.contains('sticky-product-bar--sold-out')).toBe(false);
    await waitFor(() => expect(container.querySelector('salla-add-product-button')).toBeTruthy());
    expect(
      container.querySelector('salla-add-product-button')!.getAttribute('data-product-status')
    ).toBe('out-and-notify');
  });

  it('leaves an in-stock product as it was', () => {
    const { container } = render(<AddToCartForm product={makeProduct()} />);
    expect(bar(container).classList.contains('sticky-product-bar--sold-out')).toBe(false);
  });
});

// On phones the bar is fixed off-screen until it has `is-visible`. It used to wait for
// `<html class="hydrated">`, which only `<salla-quick-buy>` (inside the hidden bar) sets.
describe('AddToCartForm sticky bar reveal', () => {
  it('renders the bar hidden on the server, so it can slide in', () => {
    const html = renderToString(<AddToCartForm product={makeProduct()} />);
    expect(html).toContain('sticky-product-bar');
    expect(html).not.toContain('is-visible');
  });

  it('shows the bar once mounted in the browser', () => {
    const { container } = render(<AddToCartForm product={makeProduct()} />);
    expect(
      container.querySelector('.sticky-product-bar')!.classList.contains('is-visible')
    ).toBe(true);
  });
});

describe('AddToCartForm note and file tabs', () => {
  const tab = (container: HTMLElement, text: string) =>
    [...container.querySelectorAll<HTMLButtonElement>('.btn--collapse')].find((b) =>
      b.textContent?.includes(text)
    )!;

  it('says which panel each tab controls and whether it is open', () => {
    const { container } = render(
      <AddToCartForm product={makeProduct({ can_add_note: true, can_upload_file: true })} />
    );
    const note = tab(container, 'pages.products.add_note');
    const panel = container.querySelector(`#${note.getAttribute('aria-controls')}`)!;

    expect(note.getAttribute('aria-expanded')).toBe('false');
    expect(panel.querySelector('textarea[name="notes"]')).toBeTruthy();

    fireEvent.click(note);
    expect(note.getAttribute('aria-expanded')).toBe('true');
    expect(tab(container, 'pages.products.add_file').getAttribute('aria-expanded')).toBe('false');
  });

  it('keeps a closed panel out of the tab order, so Tab does not land on a hidden field', () => {
    const { container } = render(<AddToCartForm product={makeProduct({ can_add_note: true })} />);
    const note = tab(container, 'pages.products.add_note');
    const panel = container.querySelector(`#${note.getAttribute('aria-controls')}`)!;

    expect(panel.hasAttribute('inert')).toBe(true);
    fireEvent.click(note);
    expect(panel.hasAttribute('inert')).toBe(false);
  });

  it('still posts a note the shopper typed and then closed the tab on', () => {
    const { container } = render(<AddToCartForm product={makeProduct({ can_add_note: true })} />);
    const note = tab(container, 'pages.products.add_note');

    fireEvent.click(note);
    fireEvent.change(container.querySelector('textarea[name="notes"]')!, {
      target: { value: 'Gift wrap' },
    });
    fireEvent.click(note);

    const form = container.querySelector<HTMLFormElement>('form')!;
    expect(new FormData(form).get('notes')).toBe('Gift wrap');
  });
});

const bundleHost = (container: HTMLElement) =>
  container.querySelector('salla-multiple-bundle-product');

describe('AddToCartForm custom bundle picker', () => {
  // The product API this theme reads sends the group data as `bundle.sections` and never
  // sends `has_bundle_products`, so the picker must follow the sections (SP-25037).
  const groupProduct = (bundle?: { sections?: unknown[] }) =>
    ({ ...makeProduct({ type: 'group_products' }), bundle }) as Product;

  it('renders the picker for a custom group whose payload carries bundle sections', () => {
    const { container } = render(
      <AddToCartForm
        product={groupProduct({
          sections: [{ id: 566238346, name: 'اختر محصول او اكثر', products: [{ id: 1871087340 }] }],
        })}
      />
    );

    expect(bundleHost(container)).toBeTruthy();
  });

  it('renders nothing when the section list is empty', () => {
    const { container } = render(<AddToCartForm product={groupProduct({ sections: [] })} />);

    expect(bundleHost(container)).toBeNull();
  });

  it('renders nothing for a product with no bundle at all', () => {
    const { container } = render(<AddToCartForm product={makeProduct()} />);

    expect(bundleHost(container)).toBeNull();
  });
});

describe('AddToCartForm product options', () => {
  // Once Twilight is loaded (any client-side navigation), the element runs as soon
  // as it enters the page, and fetches its own options when it has none by then.
  it('has its options and product id before the element enters the page', async () => {
    const onConnect = vi.fn();
    customElements.define(
      'salla-product-options',
      class extends HTMLElement {
        connectedCallback() {
          onConnect(this.getAttribute('options'), this.getAttribute('product-id'));
        }
      }
    );
    (window as unknown as { salla: unknown }).salla = {};
    const options = [{ id: 1, name: 'Country', type: 'country', details: [] }];

    render(<AddToCartForm product={makeProduct({ options: options as never })} />);

    await waitFor(() => expect(onConnect).toHaveBeenCalled());
    expect(onConnect).toHaveBeenCalledWith(JSON.stringify(options), '266863684');
  });
});
