import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import { ProductPage } from '../../../app/components/product/ProductPage';

const product = { id: 1719486212, name: 'Part' };

vi.mock('@salla.sa/twilight-components-react/quick-order', () => ({ SallaQuickOrder: () => null }));
vi.mock('@salla.sa/twilight-components-react/offer', () => ({ SallaOffer: () => null }));
vi.mock('@salla.sa/twilight-components-react/reviews', () => ({ SallaReviews: () => null }));
vi.mock('@salla.sa/twilight-components-react/reviews-summary', () => ({
  SallaReviewsSummary: () => null,
}));
vi.mock('@salla.sa/twilight-components-react/loyalty', () => ({ SallaLoyalty: () => null }));
vi.mock('@salla.sa/twilight-components-react/social-share', () => ({ SallaSocialShare: () => null }));
vi.mock('@salla.sa/twilight-components-react/comments', () => ({
  SallaComments: ({ itemId, hideWhenEmpty }: { itemId: number; hideWhenEmpty?: boolean }) => (
    <div
      className="salla-comments"
      data-item-id={itemId}
      data-hide-when-empty={hideWhenEmpty ? 'true' : 'false'}
    />
  ),
}));
vi.mock('@salla.sa/twilight-theme-engine/hooks', () => ({
  HookSlot: ({ name }: { name: string }) => <div data-hook-slot={name} />,
}));
vi.mock('@salla.sa/twilight-theme-engine/i18n', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock('@salla.sa/twilight-theme-engine/hooks/useProduct', () => ({
  useProduct: (initial: unknown) => ({ product: initial }),
}));
vi.mock('@salla.sa/twilight-theme-engine/hooks/useComments', () => ({
  useComments: () => ({ commentsKey: 0, refresh: vi.fn() }),
}));
vi.mock('@salla.sa/twilight-theme-engine/common', () => ({
  Breadcrumb: () => null,
  RenderWhenVisible: ({ children, id }: { children: React.ReactNode; id?: string }) => (
    <section id={id}>{children}</section>
  ),
}));
vi.mock('@salla.sa/twilight-theme-engine/home', () => ({ PageBlocks: () => null }));
const themeSettings: Record<string, unknown> = {};
vi.mock('@salla.sa/twilight-theme-engine/providers', () => ({
  useTwilight: () => ({
    theme: { settings: themeSettings },
    store: { settings: { rating: { show_on_product: true } } },
  }),
}));
vi.mock('@salla.sa/twilight-theme-engine/product', () => ({
  ProductStickyBar: ({ enabled }: { enabled: boolean }) =>
    enabled ? <div data-testid="desktop-sticky" /> : null,
  trackProductEvent: (event: string, payload: unknown) =>
    void Promise.resolve().then(() => window.salla?.event?.dispatch?.(event, payload)),
  ProductBrandCard: () => null,
  ProductDelivery: () => null,
  ProductInstallments: () => null,
  ProductRatingCard: () => null,
  ProductRewardCard: () => null,
  ProductSavings: () => null,
  ProductTopReview: () => null,
  useRecentlyViewedIds: () => [],
}));
vi.mock('../../../app/components/product/ProductGallery', () => ({ ProductGallery: () => null }));
vi.mock('../../../app/components/product/ProductDetails', () => ({
  ProductDetails: ({ afterPrice }: { afterPrice?: React.ReactNode }) => <>{afterPrice}</>,
}));
vi.mock('../../../app/components/product/AddToCartForm', () => ({ AddToCartForm: () => null }));
vi.mock('../../../app/components/common', () => ({
  BlockHookSlot: ({ wrapper }: { wrapper: string }) => <div className={wrapper} />,
}));
vi.mock('../../../app/components/home', () => ({ ProductsSlider: () => null }));

const render$ = () => render(<ProductPage product={product as never} page={{} as never} />);

/** Every hook the page draws, in page order. */
const hooksIn = (container: HTMLElement) =>
  Array.from(container.querySelectorAll<HTMLElement>('[data-hook-slot], .s-before-reviews, .s-before-related, .s-after-related')).map(
    (el) => el.dataset.hookSlot ?? el.className
  );

const shownSections = (container: HTMLElement) =>
  Array.from(container.querySelectorAll<HTMLElement>('[data-pdp-section]')).map(
    (el) => el.dataset.pdpSection
  );

const dispatch = vi.fn();
beforeEach(() => {
  dispatch.mockClear();
  (window as unknown as { salla: unknown }).salla = { onReady: () => Promise.resolve(), event: { dispatch } };
});

afterEach(() => {
  for (const key of Object.keys(themeSettings)) delete themeSettings[key];
});

describe('ProductPage layout', () => {
  it('keeps the page as it was by default', () => {
    // No `pdp_layout` saved: a store that never chose gets the classic page.
    const { container } = render$();
    expect(shownSections(container)).toEqual([]);
    expect(container.querySelector(`#product-${product.id}`)).not.toBeNull();
  });

  it('draws the new design, in its fixed order, when the setting says so', () => {
    themeSettings.pdp_layout = [{ value: 'new' }];
    const { container } = render$();
    expect(shownSections(container)).toEqual([
      'gallery',
      'summary',
      'installments',
      'savings',
      'purchase',
      'delivery',
      'offers',
      'reviews',
      'related',
    ]);
    // The editor canvas finds its fixed parts by these hook wrappers.
    for (const wrapper of ['s-before-product-info', 's-before-reviews', 's-before-related']) {
      expect(container.querySelector(`.${wrapper}`)).not.toBeNull();
    }
    expect(container.querySelector('[data-testid="desktop-sticky"]')).not.toBeNull();
  });

  it('draws the hooks at the same places as the classic page', () => {
    themeSettings.pdp_layout = 'new';
    const { container } = render$();
    const places = [
      'product:details.start',
      'product:details.end',
      'product:single.form.start',
      'product:single.form.end',
      'product:single.description.end',
      's-before-reviews',
      's-before-related',
      's-after-related',
    ];
    expect(hooksIn(container).filter((name) => places.includes(name))).toEqual(places);
  });

  it('keeps the page as it was with the classic layout', () => {
    themeSettings.pdp_layout = [{ value: 'classic' }];
    const { container } = render$();
    expect(shownSections(container)).toEqual([]);
    expect(container.querySelector(`#product-${product.id}`)).not.toBeNull();
    expect(container.querySelector('[data-testid="desktop-sticky"]')).toBeNull();
  });

  it('reports the layout in pdp_viewed, and treats an unsaved sticky setting as on', async () => {
    themeSettings.pdp_layout = 'new';
    render$();
    await vi.waitFor(() => expect(dispatch).toHaveBeenCalledTimes(1));
    expect(dispatch).toHaveBeenCalledWith('pdp_viewed', {
      product_id: product.id,
      layout: 'new',
      sticky_enabled: true,
    });
  });

  it('has no desktop sticky bar when the merchant turned the sticky bar off', () => {
    themeSettings.pdp_layout = 'new';
    themeSettings.sticky_add_to_cart = false;
    const { container } = render$();
    expect(container.querySelector('[data-testid="desktop-sticky"]')).toBeNull();
  });
});

describe('ProductPage reviews', () => {
  it('hides the reviews block when there is nothing to show, instead of an empty frame', () => {
    const { container } = render(
      <ProductPage product={product as never} page={{} as never} />
    );
    const comments = container.querySelector('.salla-comments');
    expect(comments?.getAttribute('data-item-id')).toBe(String(product.id));
    expect(comments?.getAttribute('data-hide-when-empty')).toBe('true');
  });

  it('gives the reviews block the anchor the summary rating link scrolls to', () => {
    render$();
    expect(document.querySelector('#pdp-reviews')).not.toBeNull();
  });
});
