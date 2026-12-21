import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import { ProductPage } from '../../../app/components/product/ProductPage';
import { resolvePdpSections } from '../../../app/lib/pdpSections';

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
const saved = vi.hoisted(() => ({ blocks: [] as Record<string, unknown>[] }));
vi.mock('../../../app/hooks/usePdpSections', () => ({
  usePdpSections: () => ({ sections: resolvePdpSections(saved.blocks as never), settled: true }),
}));
vi.mock('../../../app/components/product/sections/DesktopStickyBar', () => ({
  DesktopStickyBar: ({ enabled }: { enabled: boolean }) =>
    enabled ? <div data-testid="desktop-sticky" /> : null,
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
  saved.blocks = [];
});

describe('ProductPage layout', () => {
  it('keeps the page as it was by default', () => {
    // No `pdp_layout` saved: a store that never chose gets the classic page.
    const { container } = render$();
    expect(shownSections(container)).toEqual([]);
    expect(container.querySelector(`#product-${product.id}`)).not.toBeNull();
  });

  it('draws the page as sections when the setting says so', () => {
    themeSettings.pdp_layout = [{ value: 'sections' }];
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

  it('follows the order the merchant saved and leaves out the sections switched off', () => {
    themeSettings.pdp_layout = 'sections';
    saved.blocks = [
      { path: 'product.purchase', id: 5 },
      { path: 'product.summary', id: 6 },
      { path: 'product.related', id: 7 },
      { path: 'product.reviews', id: 8, is_visible: false },
    ];
    const { container } = render$();
    expect(shownSections(container)).toEqual(['gallery', 'purchase', 'delivery', 'summary', 'installments', 'savings', 'offers', 'related']);
    // A saved section carries its editor id, for the theme editor's canvas.
    expect(container.querySelector('[data-pdp-section="purchase"]')?.getAttribute('data-live-block')).toBe('5');
  });

  const defaultHooks = [
    'product:details.start',
    'product:details.end',
    'product:single.form.start',
    'product:single.form.end',
    'product:single.description.end',
    's-before-reviews',
    's-before-related',
    's-after-related',
  ];

  it('draws the hooks at their places, whichever sections are shown or moved', () => {
    themeSettings.pdp_layout = 'sections';
    const hooks = (blocks: Record<string, unknown>[]) => {
      saved.blocks = blocks;
      const { container, unmount } = render$();
      const found = hooksIn(container).filter((name) => defaultHooks.includes(name));
      unmount();
      return found;
    };
    const byDefault = hooks([]);
    expect(byDefault).toEqual(defaultHooks);

    // Hidden sections leave their hooks where they were.
    expect(
      hooks([
        { path: 'product.summary', is_visible: false },
        { path: 'product.purchase', is_visible: false },
        { path: 'product.reviews', is_visible: false },
        { path: 'product.related', is_visible: false },
      ])
    ).toEqual(defaultHooks);

    // So do moved ones.
    expect(
      hooks([
        { path: 'product.purchase', id: 1 },
        { path: 'product.summary', id: 2 },
        { path: 'product.related', id: 3 },
        { path: 'product.reviews', id: 4 },
      ])
    ).toEqual(defaultHooks);
  });

  it('keeps the page as it was with the classic layout', () => {
    themeSettings.pdp_layout = [{ value: 'classic' }];
    const { container } = render$();
    expect(shownSections(container)).toEqual([]);
    expect(container.querySelector(`#product-${product.id}`)).not.toBeNull();
    expect(container.querySelector('[data-testid="desktop-sticky"]')).toBeNull();
  });

  it('reports the sections it draws in pdp_viewed, and treats an unsaved sticky setting as on', async () => {
    themeSettings.pdp_layout = 'sections';
    saved.blocks = [{ path: 'product.reviews', id: 8, is_visible: false }];
    render$();
    await vi.waitFor(() => expect(dispatch).toHaveBeenCalledTimes(1));
    expect(dispatch).toHaveBeenCalledWith('pdp_viewed', {
      product_id: product.id,
      layout: 'sections',
      sticky_enabled: true,
      sections: ['gallery', 'summary', 'installments', 'savings', 'purchase', 'delivery', 'offers', 'related'],
    });
  });

  it('reports no sections for the classic layout', async () => {
    themeSettings.pdp_layout = [{ value: 'classic' }];
    render$();
    await vi.waitFor(() => expect(dispatch).toHaveBeenCalledTimes(1));
    expect(dispatch.mock.calls[0][1]).toMatchObject({ layout: 'classic', sections: [] });
  });

  it('has no desktop sticky bar when the merchant turned the sticky bar off', () => {
    themeSettings.pdp_layout = 'sections';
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
