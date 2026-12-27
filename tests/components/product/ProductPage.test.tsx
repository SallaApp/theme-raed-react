import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import { ProductPage } from '../../../app/components/product/ProductPage';

const product = { id: 1719486212, name: 'Part' };

vi.mock('@salla.sa/twilight-components-react/quick-order', () => ({ SallaQuickOrder: () => null }));
vi.mock('@salla.sa/twilight-components-react/offer', () => ({ SallaOffer: () => null }));
vi.mock('@salla.sa/twilight-components-react/comments', () => ({
  SallaComments: ({ itemId, hideWhenEmpty }: { itemId: number; hideWhenEmpty?: boolean }) => (
    <div
      className="salla-comments"
      data-item-id={itemId}
      data-hide-when-empty={hideWhenEmpty ? 'true' : 'false'}
    />
  ),
}));
vi.mock('@salla.sa/twilight-theme-engine/hooks', () => ({ HookSlot: () => null }));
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
  RenderWhenVisible: ({ children }: { children: React.ReactNode }) => <section>{children}</section>,
}));
vi.mock('@salla.sa/twilight-theme-engine/home', () => ({ PageBlocks: () => null }));
vi.mock('@salla.sa/twilight-theme-engine/providers', () => ({
  useTwilight: () => ({
    // TEMPORARY for QA: these cover the classic page, which is now the one to switch to.
    theme: { settings: { pdp_new_design: false } },
    store: { settings: { rating: { show_on_product: true } } },
  }),
}));
vi.mock('../../../app/components/product/ProductGallery', () => ({ ProductGallery: () => null }));
vi.mock('../../../app/components/product/ProductDetails', () => ({ ProductDetails: () => null }));
vi.mock('../../../app/components/product/AddToCartForm', () => ({ AddToCartForm: () => null }));
vi.mock('../../../app/components/common', () => ({ BlockHookSlot: () => null }));
vi.mock('../../../app/components/home', () => ({ ProductsSlider: () => null }));

describe('ProductPage reviews', () => {
  it('hides the reviews block when there is nothing to show, instead of an empty frame', () => {
    const { container } = render(
      <ProductPage product={product as never} page={{} as never} />
    );
    const comments = container.querySelector('.salla-comments');
    expect(comments?.getAttribute('data-item-id')).toBe(String(product.id));
    expect(comments?.getAttribute('data-hide-when-empty')).toBe('true');
  });
});
