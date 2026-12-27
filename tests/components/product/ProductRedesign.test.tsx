import { describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import { ProductPage } from '../../../app/components/product/ProductPage';

const settings: Record<string, unknown> = {};
vi.mock('@salla.sa/twilight-theme-engine/providers', () => ({
  useTwilight: () => ({ theme: { settings }, store: { settings: {} } }),
}));
vi.mock('@salla.sa/twilight-theme-engine/i18n', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock('@salla.sa/twilight-theme-engine/hooks/useProduct', () => ({
  useProduct: (product: unknown) => ({ product }),
}));
vi.mock('@salla.sa/twilight-theme-engine/hooks/useComments', () => ({
  useComments: () => ({ commentsKey: 'k' }),
}));
vi.mock('@salla.sa/twilight-theme-engine/product', () => ({ useProductPageTracking: () => {} }));
vi.mock('../../../app/components/product/ProductRedesign', () => ({
  ProductRedesign: () => <div data-testid="redesign" />,
}));
vi.mock('@salla.sa/twilight-theme-engine/hooks', () => ({ HookSlot: () => null }));
vi.mock('@salla.sa/twilight-theme-engine/common', () => ({
  Breadcrumb: () => null,
  RenderWhenVisible: () => null,
}));
vi.mock('@salla.sa/twilight-theme-engine/home', () => ({ PageBlocks: () => null }));
vi.mock('@salla.sa/twilight-components-react/offer', () => ({ SallaOffer: () => null }));
vi.mock('@salla.sa/twilight-components-react/quick-order', () => ({ SallaQuickOrder: () => null }));
vi.mock('@salla.sa/twilight-components-react/comments', () => ({ SallaComments: () => null }));
vi.mock('../../../app/components/common', () => ({ BlockHookSlot: () => null }));
vi.mock('../../../app/components/home', () => ({ ProductsSlider: () => null }));
vi.mock('../../../app/components/product/ProductGallery', () => ({
  ProductGallery: () => <div data-testid="classic" />,
}));
vi.mock('../../../app/components/product/ProductDetails', () => ({ ProductDetails: () => null }));
vi.mock('../../../app/components/product/AddToCartForm', () => ({ AddToCartForm: () => null }));

const draw = () => render(<ProductPage product={{ id: 7 } as never} page={{} as never} />);

describe('pdp_new_design', () => {
  // TEMPORARY for QA: the default is the new design. Revert with `ProductPage`.
  it('draws the new design when the store has no value', () => {
    const { queryByTestId } = draw();
    expect(queryByTestId('redesign')).toBeTruthy();
    expect(queryByTestId('classic')).toBeNull();
  });

  it('keeps the page as before when the merchant switches it off', () => {
    settings.pdp_new_design = false;
    const { queryByTestId } = draw();
    expect(queryByTestId('classic')).toBeTruthy();
    expect(queryByTestId('redesign')).toBeNull();
  });

  it('draws the new design when on', () => {
    settings.pdp_new_design = true;
    const { queryByTestId } = draw();
    expect(queryByTestId('redesign')).toBeTruthy();
    expect(queryByTestId('classic')).toBeNull();
  });
});
