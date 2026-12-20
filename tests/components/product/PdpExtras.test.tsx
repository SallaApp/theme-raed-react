import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import { RedeemCard } from '../../../app/components/product/sections/RedeemCard';
import { viewedProductIds } from '../../../app/components/product/sections/RelatedSection';

vi.mock('../../../app/components/common', () => ({ BlockHookSlot: () => null }));
vi.mock('@salla.sa/twilight-theme-engine/common', () => ({ Link: () => null, RenderWhenVisible: () => null }));
vi.mock('@salla.sa/twilight-theme-engine/hooks', () => ({ HookSlot: () => null }));
vi.mock('../../../app/components/home', () => ({ ProductsSlider: () => null }));
vi.mock('@salla.sa/twilight-components-react/loyalty', () => ({ SallaLoyalty: () => null }));
vi.mock('@salla.sa/twilight-theme-engine/i18n', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock('@salla.sa/twilight-theme-engine/providers', () => ({
  useTwilight: () => ({ store: { id: 5, settings: { is_loyalty_enabled: true } } }),
}));

const program = (product_id: number) =>
  vi.fn().mockResolvedValue({
    data: { prizes: [{ items: [{ product_id, cost_points: 40 }] }] },
  });

afterEach(() => {
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

describe('RedeemCard', () => {
  it('offers the product for its points when it is a reward', async () => {
    vi.stubGlobal('salla', { loyalty: { getProgram: program(7) } });
    const { findByTestId } = render(<RedeemCard product={{ id: 7 } as never} />);
    expect((await findByTestId('pdp-redeem')).textContent).toContain('40');
  });

  it('draws nothing when the reward is another product', async () => {
    const getProgram = program(8);
    vi.stubGlobal('salla', { loyalty: { getProgram } });
    const { container } = render(<RedeemCard product={{ id: 7 } as never} />);
    await vi.waitFor(() => expect(getProgram).toHaveBeenCalled());
    expect(container.innerHTML).toBe('');
  });
});

describe('viewedProductIds', () => {
  it('lists the other viewed products, and nothing for a broken record', () => {
    window.localStorage.setItem('s-viewed-products-5', JSON.stringify(['7', '9', '11']));
    expect(viewedProductIds(5, 7)).toEqual([9, 11]);
    window.localStorage.setItem('s-viewed-products-5', 'oops');
    expect(viewedProductIds(5, 7)).toEqual([]);
  });
});
