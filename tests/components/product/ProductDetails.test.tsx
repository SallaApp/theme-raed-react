import type { ReactNode } from 'react';
import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from 'vitest';
import { render, waitFor, act, fireEvent } from '@testing-library/react';
import { resetWishlistStore } from '@salla.sa/twilight-theme-engine/hooks/useWishlist';
import type { Product } from '@salla.sa/twilight-theme-engine/types';
import { ProductDetails } from '../../../app/components/product/ProductDetails';

vi.mock('@salla.sa/twilight-theme-engine/i18n', () => ({
  useTranslation: () => ({
    locale: 'ar',
    t: (key: string) => key,
  }),
}));

// A multi-market store whose shoppers may switch markets; tests override `scope`.
const twilight: { store: { scope: { name: string; display_as?: string } | null } } = {
  store: { scope: { name: 'Riyadh' } },
};

vi.mock('@salla.sa/twilight-theme-engine/providers', () => ({
  useTwilight: () => twilight,
}));

vi.mock('@salla.sa/twilight-theme-engine/hooks', () => ({
  HookSlot: ({ name }: { name: string }) => <div data-hook-slot={name} />,
}));

// The real `Image`, but a plain `<a>` for `Link`, which needs the router's LinkProvider.
vi.mock('@salla.sa/twilight-theme-engine/common', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@salla.sa/twilight-theme-engine/common')>()),
  Link: ({ to, children, className }: { to: string; children?: ReactNode; className?: string }) => (
    <a href={to} className={className}>
      {children}
    </a>
  ),
}));

// jsdom has no IntersectionObserver; report every element as visible so the
// deferred-hydration wrappers mount.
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
    ...overrides,
  }) as Product;

const skuValue = (container: HTMLElement) =>
  container.querySelector('.text-unicode')?.textContent ?? null;

describe('ProductDetails SKU row', () => {
  it('shows the product SKU when no live SKU is passed', async () => {
    const { container } = render(<ProductDetails product={makeProduct({ sku: 'PARENT' })} />);

    await waitFor(() => expect(skuValue(container)).toBe('PARENT'));
  });

  it('shows the selected variant SKU over the loader SKU', async () => {
    const { container } = render(
      <ProductDetails product={makeProduct({ sku: 'PARENT' })} sku="VAR-1" />
    );

    await waitFor(() => expect(skuValue(container)).toBe('VAR-1'));
  });

  it('hides the row when the selected variant has no SKU', async () => {
    const { container } = render(
      <ProductDetails product={makeProduct({ sku: 'PARENT' })} sku="" />
    );

    await waitFor(() => expect(container.querySelector('h1')).toBeTruthy());
    expect(container.querySelector('.text-unicode')).toBeNull();
  });
});

const barcodeValue = (container: HTMLElement) =>
  [...container.querySelectorAll('.text-unicode')].find((el) =>
    el.previousElementSibling?.textContent?.includes('pages.products.barcode')
  )?.textContent ?? null;

describe('ProductDetails barcode row', () => {
  it('shows the product barcode when no live barcode is passed', async () => {
    const { container } = render(
      <ProductDetails product={makeProduct({ barcode: 'PARENT-BC' })} />
    );

    await waitFor(() => expect(barcodeValue(container)).toBe('PARENT-BC'));
  });

  it('shows the selected variant barcode over the loader barcode', async () => {
    const { container } = render(
      <ProductDetails product={makeProduct({ barcode: 'PARENT-BC' })} barcode="VAR-BC" />
    );

    await waitFor(() => expect(barcodeValue(container)).toBe('VAR-BC'));
  });

  it('hides the row when the selected variant has no barcode', async () => {
    const { container } = render(
      <ProductDetails product={makeProduct({ barcode: 'PARENT-BC' })} barcode="" />
    );

    await waitFor(() => expect(container.querySelector('h1')).toBeTruthy());
    expect(container.textContent).not.toContain('pages.products.barcode');
  });
});

describe('ProductDetails select branch', () => {
  const dispatch = vi.fn();

  beforeEach(() => {
    dispatch.mockClear();
    twilight.store = { scope: { name: 'Riyadh' } };
    (window as unknown as { salla: unknown }).salla = {
      event: { on: vi.fn(), off: vi.fn(), dispatch },
    };
  });

  afterEach(() => {
    delete (window as unknown as { salla?: unknown }).salla;
  });

  const selectBranch = async (container: HTMLElement) =>
    waitFor(() => {
      const label = [...container.querySelectorAll('span')].find(
        (span) => span.textContent === 'pages.products.select_branch'
      );
      expect(label).toBeTruthy();
      return label!.parentElement!;
    });

  it('is a button that opens the branch picker without changing the URL', async () => {
    const { container } = render(
      <ProductDetails product={makeProduct({ id: 42, show_availability: true })} />
    );
    const control = await selectBranch(container);

    expect(control.tagName).toBe('BUTTON');
    expect(control.getAttribute('type')).toBe('button');
    expect(control.hasAttribute('href')).toBe(false);

    fireEvent.click(control);
    expect(dispatch).toHaveBeenCalledWith('scopes::open', {
      mode: 'availability',
      product_id: '42',
    });
  });

  it('is hidden when the store locks the market to the visitor IP', async () => {
    twilight.store = { scope: { name: 'Riyadh', display_as: 'ip_address' } };
    const { container } = render(
      <ProductDetails product={makeProduct({ show_availability: true })} />
    );
    await act(async () => {});

    const label = [...container.querySelectorAll('span')].find(
      (span) => span.textContent === 'pages.products.select_branch'
    );
    expect(label).toBeUndefined();
  });

  it('points its arrow forward in both directions, after the text', async () => {
    const { container } = render(
      <ProductDetails product={makeProduct({ show_availability: true })} />
    );
    const control = await selectBranch(container);
    const arrow = control.querySelector('.sicon-keyboard_arrow_left')!;

    // `ltr.scss` swaps the glyph to the right arrow under `.with-arrow`.
    expect(control.classList.contains('with-arrow')).toBe(true);
    expect(arrow.classList.contains('ms-2')).toBe(true);
    expect(arrow.classList.contains('mr-2')).toBe(false);
    // The hover nudge follows the arrow.
    expect(arrow.classList.contains('rtl:group-hover:-translate-x-1')).toBe(true);
    expect(arrow.classList.contains('ltr:group-hover:translate-x-1')).toBe(true);
    expect(arrow.classList.contains('group-hover:-translate-x-1')).toBe(false);
  });
});

describe('ProductDetails description hooks', () => {
  it('renders .start and description once, and leaves .end to the page after the form (as in Twig)', async () => {
    const { container } = render(<ProductDetails product={makeProduct()} />);
    const count = (name: string) => container.querySelectorAll(`[data-hook-slot="${name}"]`).length;
    await waitFor(() => expect(count('product:single.description.start')).toBe(1));
    expect(count('product:single.description')).toBe(1);
    expect(count('product:single.description.end')).toBe(0);
  });
});

describe('ProductDetails wishlist heart', () => {
  const onAdded: Array<(e: unknown, id: number) => void> = [];

  beforeEach(() => {
    resetWishlistStore();
    localStorage.clear();
    onAdded.length = 0;
    (window as unknown as { salla: unknown }).salla = {
      init: vi.fn(),
      event: { on: vi.fn(), off: vi.fn() },
      storage: { get: vi.fn(() => [111]) },
      wishlist: {
        toggle: vi.fn(),
        event: {
          onAdded: vi.fn((cb) => onAdded.push(cb)),
          onRemoved: vi.fn(),
        },
      },
    };
  });

  afterEach(() => {
    delete (window as unknown as { salla?: unknown }).salla;
  });

  const heart = (container: HTMLElement) =>
    container.querySelector('.product-details__title-actions .btn--wishlist');

  it('shows a saved product as added', async () => {
    const { container } = render(<ProductDetails product={makeProduct({ id: 111 })} />);

    await waitFor(() => expect(heart(container)?.className).toContain('is-added'));
  });

  it('labels the heart with the translated wishlist text', async () => {
    const { container } = render(<ProductDetails product={makeProduct({ id: 111 })} />);

    await waitFor(() =>
      expect(heart(container)?.getAttribute('aria-label')).toBe('pages.products.add_to_wishlist')
    );
  });

  it('marks the heart with the product id, as Twig does, so wishlist apps can find it', async () => {
    const { container } = render(<ProductDetails product={makeProduct({ id: 111 })} />);

    await waitFor(() => expect(heart(container)?.getAttribute('data-id')).toBe('111'));
  });

  it('switches to added when the SDK adds the product', async () => {
    const { container } = render(<ProductDetails product={makeProduct({ id: 222 })} />);
    await waitFor(() => expect(heart(container)?.className).toContain('not-added'));

    act(() => onAdded.forEach((cb) => cb({}, 222)));

    await waitFor(() => expect(heart(container)?.className).toContain('is-added'));
  });

  it('tells screen readers whether the product is saved, through the pressed state', async () => {
    const { container } = render(<ProductDetails product={makeProduct({ id: 222 })} />);
    await waitFor(() => expect(heart(container)?.getAttribute('aria-pressed')).toBe('false'));

    act(() => onAdded.forEach((cb) => cb({}, 222)));

    await waitFor(() => expect(heart(container)?.getAttribute('aria-pressed')).toBe('true'));
    expect(heart(container)?.querySelector('i')?.getAttribute('aria-hidden')).toBe('true');
  });
});

describe('ProductDetails price', () => {
  afterEach(() => {
    document.cookie = 's-curr=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
  });

  it('labels the price in the currency the visitor chose, not the SAR the API reports', async () => {
    document.cookie = 's-curr=EUR; path=/';
    const { container } = render(
      <ProductDetails product={makeProduct({ price: 118.66, currency: 'SAR' })} />
    );

    const price = () =>
      [...container.querySelectorAll('p')].find((p) => p.textContent?.includes('118.66'));
    await waitFor(() => expect(price()?.textContent).toContain('EUR'));
    expect(price()?.querySelector('.sicon-sar')).toBeNull();
  });
});

describe('ProductDetails remaining quantity', () => {
  it('shows the remaining count for an out of stock product, as Twig does', async () => {
    const { container } = render(
      <ProductDetails
        product={makeProduct({ status: 'out', can_show_remained_quantity: true, quantity: 0 })}
      />
    );

    await waitFor(() => expect(container.textContent).toContain('pages.products.remained 0'));
    expect(container.textContent).not.toContain('blocks.product.in_stock');
  });

  it('keeps the in stock row while quantity is left', async () => {
    const { container } = render(
      <ProductDetails product={makeProduct({ can_show_remained_quantity: true, quantity: 19 })} />
    );

    await waitFor(() => expect(container.textContent).toContain('blocks.product.in_stock (19)'));
    expect(container.textContent).not.toContain('pages.products.remained');
  });

  // The sold / remaining box (`mb-5 inline-flex text-sm`).
  const quantityBox = (container: HTMLElement) =>
    container.querySelector('div.mb-5.inline-flex.text-sm');

  it('leaves no empty gap for a product that sold 0 with the remaining count hidden', async () => {
    const { container } = render(
      <ProductDetails product={makeProduct({ sold_quantity: 0, can_show_remained_quantity: false })} />
    );

    await waitFor(() => expect(container.textContent).toContain('Product'));
    expect(quantityBox(container)).toBeNull();
  });

  it('still shows the sold count once something has sold', async () => {
    const { container } = render(
      <ProductDetails product={makeProduct({ sold_quantity: 3, can_show_remained_quantity: false })} />
    );

    await waitFor(() => expect(quantityBox(container)?.textContent).toContain('pages.products.sold'));
  });
});

describe('ProductDetails brand', () => {
  it('shows the brand as a logo link above the title, as the page always did', () => {
    const { container } = render(
      <ProductDetails
        product={makeProduct({
          brand: { id: 7, name: 'Brand', url: '/brand', logo: 'https://cdn.test/logo.png' },
        } as Partial<Product>)}
      />
    );
    const link = container.querySelector<HTMLAnchorElement>('.product-brand a.brand-logo');
    expect(link?.getAttribute('href')).toBe('/brand');
    expect(container.querySelector('a.product-brand')).toBeNull();
  });

  it('shows the brand name as a text link in the redesign', async () => {
    const { container } = render(
      <ProductDetails
        designOrder
        product={makeProduct({
          brand: { id: 7, name: 'Brand', url: '/brand', logo: 'https://cdn.test/logo.png' },
        } as Partial<Product>)}
      />
    );

    const link = await waitFor(() => {
      const el = container.querySelector<HTMLAnchorElement>('a.product-brand');
      expect(el).toBeTruthy();
      return el!;
    });
    expect(link.textContent).toBe('Brand');
    expect(link.getAttribute('href')).toBe('/brand');
  });

  it('shows no brand link when the product has no brand name', () => {
    const { container } = render(<ProductDetails product={makeProduct({ brand: undefined })} />);
    expect(container.querySelector('.product-brand')).toBeNull();
  });
});

describe('ProductDetails description embeds', () => {
  it('loads iframes lazily unless the merchant set their own loading', async () => {
    const description =
      '<p>Intro</p><iframe class="ql-video" src="https://www.youtube.com/embed/x"></iframe>' +
      '<iframe loading="eager" src="https://maps.test/embed"></iframe>' +
      '<iframe loading = "eager" src="https://maps.test/spaced"></iframe>' +
      '<iframe title="A > B" loading="eager" src="https://maps.test/quoted"></iframe>' +
      '<iframe title="no loading=here" src="https://player.vimeo.com/video/1"></iframe>';
    const { container } = render(<ProductDetails product={makeProduct({ description })} />);

    const frames = () => [...container.querySelectorAll('.product__description iframe')];
    await waitFor(() => expect(frames()).toHaveLength(5));
    expect(frames().map((frame) => frame.getAttribute('loading'))).toEqual([
      'lazy',
      'eager',
      'eager',
      'eager',
      'lazy',
    ]);
  });

  it('shows a YouTube video as a thumbnail and loads the player only once it is played', async () => {
    const description =
      '<p>Intro</p><iframe src="https://www.youtube.com/embed/dQw4w9WgXcQ"></iframe>';
    const { container } = render(<ProductDetails product={makeProduct({ description })} />);

    const facade = await waitFor(() => {
      const element = container.querySelector<HTMLButtonElement>('.product__description .video-facade');
      expect(element).toBeTruthy();
      return element!;
    });
    expect(container.querySelector('.product__description iframe')).toBeNull();
    expect(facade.getAttribute('aria-label')).toBe('pages.products.play_video');

    fireEvent.click(facade.querySelector('img')!);
    const frame = container.querySelector('.product__description iframe');
    expect(frame?.getAttribute('src')).toBe('https://www.youtube.com/embed/dQw4w9WgXcQ?autoplay=1');
    expect(container.querySelector('.video-facade')).toBeNull();
  });
});

describe('ProductDetails read more', () => {
  const longProduct = () =>
    makeProduct({ description: '<p>Long text</p>', has_read_more: true } as Partial<Product>);

  it('says what the button expands and whether it has', async () => {
    const { container } = render(<ProductDetails product={longProduct()} />);
    const button = await waitFor(() => container.querySelector<HTMLElement>('#btn-show-more')!);

    expect(button.getAttribute('aria-controls')).toBe('more-content');
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(button.hasAttribute('inert')).toBe(false);
  });

  it('moves focus to the revealed text, since the button fades out and leaves the tab order', async () => {
    const { container } = render(<ProductDetails product={longProduct()} />);
    const button = await waitFor(() => container.querySelector<HTMLElement>('#btn-show-more')!);
    button.focus();

    fireEvent.click(button);

    expect(button.hasAttribute('inert')).toBe(true);
    expect(document.activeElement).toBe(container.querySelector('#more-content'));
  });
});

describe('ProductDetails rating', () => {
  it('keeps the stars as they were in the classic layout: no average, no link, no count check', () => {
    const { container } = render(
      <ProductDetails product={makeProduct({ rating: { count: 0, stars: 0 } } as Partial<Product>)} />
    );
    expect(container.querySelector('.product-details__rating')).not.toBeNull();
    expect(container.querySelector('[data-testid="pdp-rating-link"]')).toBeNull();
    expect(container.querySelector('[data-testid="pdp-rating-average"]')).toBeNull();
  });

  it('shows the average beside the stars, inside the reviews link', () => {
    const { container } = render(
      <ProductDetails designOrder product={makeProduct({ rating: { count: 128, stars: 4.5 } } as Partial<Product>)} />
    );
    const link = container.querySelector('[data-testid="pdp-rating-link"]')!;
    expect(link.querySelector('[data-testid="pdp-rating-average"]')?.textContent).toBe('4.5');
  });

  it('links to the reviews section and fires rating_link_tapped on tap', async () => {
    const dispatch = vi.fn();
    (window as unknown as { salla: unknown }).salla = {
      onReady: () => Promise.resolve(),
      event: { dispatch },
    };
    const { container } = render(
      <ProductDetails
        designOrder
        product={makeProduct({ rating: { count: 4, stars: 4.5 } } as Partial<Product>)}
      />
    );

    const link = container.querySelector<HTMLAnchorElement>('[data-testid="pdp-rating-link"]');
    expect(link).toBeTruthy();
    expect(link?.getAttribute('href')).toBe('#pdp-reviews');

    fireEvent.click(link!);
    // `trackProductEvent` dispatches after the SDK's onReady promise resolves.
    await waitFor(() =>
      expect(dispatch).toHaveBeenCalledWith('rating_link_tapped', { product_id: 266863684 })
    );
  });

  it('shows nothing when there are no reviews in the redesign', () => {
    const { container } = render(
      <ProductDetails designOrder product={makeProduct({ rating: { count: 0, stars: 0 } } as Partial<Product>)} />
    );
    expect(container.querySelector('[data-testid="pdp-rating-link"]')).toBeNull();
  });
});

describe('ProductDetails sale price', () => {
  it('draws the price the classic way: no badge, the VAT note above it', () => {
    const { container } = render(
      <ProductDetails
        product={makeProduct({
          price: 750,
          regular_price: 1000,
          sale_price: 750,
          is_on_sale: true,
          is_taxable: true,
        } as Partial<Product>)}
      />
    );
    expect(container.querySelector('[data-testid="pdp-price"]')).toBeNull();
    expect(container.querySelector('[data-testid="pdp-save-badge"]')).toBeNull();
    expect(container.querySelector('small.color-grey')).not.toBeNull();
  });

  it('shows a Save badge with the amount and percentage when discounted', () => {
    const { container } = render(
      <ProductDetails
        designOrder
        product={makeProduct({
          price: 750,
          regular_price: 1000,
          sale_price: 750,
          is_on_sale: true,
        } as Partial<Product>)}
      />
    );

    const badge = container.querySelector<HTMLElement>('[data-testid="pdp-save-badge"]');
    expect(badge?.textContent).toContain('pages.products.save');
    // The amount saved (250) as a formatted price, and the derived percentage.
    expect(badge?.textContent).toContain('250');
    expect(badge?.textContent).toContain('25%');
  });

  it('shows the old price struck through beside a neutral current price, with the % in the badge', () => {
    const { container } = render(
      <ProductDetails
        designOrder
        product={makeProduct({ is_on_sale: true, regular_price: 1000, sale_price: 850, price: 850 } as Partial<Product>)}
      />
    );
    expect(container.querySelector('[data-testid="pdp-price-current"]')?.textContent).toContain('850');
    expect(container.querySelector('[data-testid="pdp-price-was"]')?.className).toContain('line-through');
    expect(container.querySelector('[data-testid="pdp-save-badge"]')?.textContent).toContain('-15%');
  });

  it('puts the VAT note under the price, not above it', () => {
    const { container } = render(<ProductDetails designOrder product={makeProduct({ is_taxable: true } as Partial<Product>)} />);
    const price = container.querySelector('[data-testid="pdp-price"]')!;
    expect(price.querySelector('[data-testid="pdp-tax-note"]')).not.toBeNull();
  });

  it('shows no badge when the product is not on sale', () => {
    const { container } = render(
      <ProductDetails designOrder product={makeProduct({ price: 500, regular_price: 500, sale_price: 0 })} />
    );
    expect(container.querySelector('[data-testid="pdp-save-badge"]')).toBeNull();
  });
});

describe('ProductDetails design order', () => {
  const product = () => makeProduct({ sku: 'ABC-1', rating: { count: 3, stars: 5 } } as Partial<Product>);
  const before = (a: Element, b: Element) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);

  it('puts the SKU above the rating and price in the redesign', () => {
    const { container } = render(<ProductDetails product={product()} designOrder />);
    const ids = container.querySelector('[data-testid="pdp-identifiers"]')!;
    expect(ids.textContent).toContain('ABC-1');
    expect(before(ids, container.querySelector('[data-testid="pdp-rating-link"]')!)).toBe(true);
  });

  it('keeps the SKU below the price in the classic layout', () => {
    const { container, getByText } = render(<ProductDetails product={product()} />);
    expect(container.querySelector('[data-testid="pdp-identifiers"]')).toBeNull();
    expect(before(container.querySelector('h1')!, getByText('ABC-1'))).toBe(true);
  });
});

describe('ProductDetails tags', () => {
  const product = () => makeProduct({ tags: [{ name: 'oud', url: '/t/oud' }] } as Partial<Product>);

  it('draws tags as chips in the redesign and as links in the classic layout', () => {
    const redesign = render(<ProductDetails product={product()} designOrder />);
    expect(redesign.container.querySelector('[data-testid="pdp-tags"]')?.textContent).toBe('#oud');
    redesign.unmount();
    const classic = render(<ProductDetails product={product()} />);
    expect(classic.container.querySelector('[data-testid="pdp-tags"]')).toBeNull();
  });
});

describe('ProductDetails redesign facts', () => {
  const product = () =>
    makeProduct({
      category: { id: 1, name: 'Perfumes', url: '/c/1' },
      brand: { id: 2, name: 'Abaq', url: '/b/2', logo: '/logo.png' },
      weight: '0.4 kg',
      sold_quantity: 0,
      can_show_remained_quantity: true,
      quantity: 8,
      is_available: true,
      is_out_of_stock: false,
    } as Partial<Product>);

  it('lists category and weight with the codes, the brand, and what is left', () => {
    const { container, getByTestId } = render(<ProductDetails product={product()} designOrder />);
    expect(getByTestId('pdp-identifiers').textContent).toContain('Perfumes');
    expect(getByTestId('pdp-identifiers').textContent).toContain('0.4 kg');
    expect(container.querySelector('.pdp-brand-logo')).not.toBeNull();
    expect(getByTestId('pdp-low-stock').textContent).toContain('8');
    expect(getByTestId('pdp-in-stock').textContent).toContain('(8)');
  });
});

