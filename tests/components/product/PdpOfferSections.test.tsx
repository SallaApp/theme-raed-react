import { describe, expect, it, vi, afterEach } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import { InstallmentsSection } from '../../../app/components/product/sections/InstallmentsSection';
import { SavingsSection } from '../../../app/components/product/sections/SavingsSection';
import { offerSaving } from '../../../app/lib/offerSaving';

let settings: Record<string, unknown> = {};

vi.mock('@salla.sa/twilight-theme-engine/i18n', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock('@salla.sa/twilight-theme-engine/api/client', () => ({
  getActiveCurrency: (currency: string) => currency,
}));
vi.mock('@salla.sa/twilight-theme-engine/providers', () => ({
  useTwilight: () => ({ store: { settings } }),
}));
vi.mock('@salla.sa/twilight-components-react/installment', () => ({
  SallaInstallment: ({ price }: { price: string }) => <div data-testid="widget">{price}</div>,
}));
vi.mock('../../../app/components/product/PriceAmount', () => ({
  PriceAmount: ({ amount }: { amount: unknown }) => <>{String(amount)}</>,
}));

const product = {
  id: 7,
  price: 200,
  sale_price: null,
  is_on_sale: false,
  is_out_of_stock: false,
  currency: 'SAR',
  base_currency_price: 200,
};
const draw = (Section: typeof SavingsSection) =>
  render(<Section {...({ product, config: {} } as never)} />);

afterEach(() => {
  settings = {};
  vi.unstubAllGlobals();
});

describe('InstallmentsSection', () => {
  it('draws nothing without a provider', () => {
    settings = { installments: [] };
    expect(draw(InstallmentsSection).container.innerHTML).toBe('');
  });

  it('heads one card per provider with the lowest payment', () => {
    settings = { installments: { tabby: true, emkan: true, tamara: false } };
    const { container, getAllByTestId } = draw(InstallmentsSection);
    expect(getAllByTestId('pdp-installment-card')).toHaveLength(2);
    expect(container.querySelector('h2')?.textContent).toContain('pages.products.pay_from 40');
  });

  it('draws a single line for one provider', () => {
    settings = { installments: { tamara: { publicKey: 'x' } } };
    expect(draw(InstallmentsSection).getByTestId('pdp-installment-line').textContent).toContain('50');
  });

  it('keeps the SDK widgets for a provider it has no terms for', () => {
    settings = { installments: { tabby: true, madfu: true } };
    expect(draw(InstallmentsSection).getByTestId('widget').textContent).toBe('200');
  });
});

describe('offerSaving', () => {
  const offer = (type: string, details: object) => ({ id: 1, title: 'x', type, details });

  it('works out what one unit saves', () => {
    expect(offerSaving(offer('percentage', { discount_value: 10 }), 200)).toBe(20);
    expect(offerSaving(offer('fixed_amount', { discount_value: 30 }), 200)).toBe(30);
    expect(
      offerSaving(offer('bank', { discount_type: 'percentage', discount_value: 50, max_discount_amount: 40 }), 200)
    ).toBe(40);
  });

  it('claims nothing it cannot back', () => {
    expect(offerSaving(offer('buy_x_get_y', { discount_value: 10 }), 200)).toBeNull();
    expect(offerSaving(offer('percentage', { discount_value: 10, min_spend: 500 }), 200)).toBeNull();
    expect(offerSaving(offer('fixed_amount', { discount_value: 30 }), 200, false)).toBeNull();
  });
});

describe('SavingsSection', () => {
  it('draws one card per offer once they load', async () => {
    const request = vi.fn().mockResolvedValue({
      data: [{ id: 1, title: 'Bank', type: 'percentage', details: { discount_value: 10 } }],
    });
    vi.stubGlobal('salla', { api: { request } });
    const { findByTestId } = draw(SavingsSection);
    expect((await findByTestId('pdp-saving-card')).textContent).toContain('20');
    expect(request).toHaveBeenCalledWith('offers/product/7');
  });

  it('draws nothing when the request fails', async () => {
    const request = vi.fn().mockRejectedValue(new Error('down'));
    vi.stubGlobal('salla', { api: { request } });
    const { container } = draw(SavingsSection);
    await waitFor(() => expect(request).toHaveBeenCalled());
    expect(container.innerHTML).toBe('');
  });
});
