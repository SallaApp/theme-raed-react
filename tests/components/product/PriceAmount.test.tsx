import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from '@testing-library/react';
import { PriceAmount } from '../../../app/components/product/PriceAmount';

const state = { showDash: false };

vi.mock('@salla.sa/twilight-theme-engine/providers', () => ({
  useTwilight: () => ({ store: { settings: { product: { show_price_as_dash: state.showDash } } } }),
}));

vi.mock('@salla.sa/twilight-theme-engine/common', () => ({
  CurrencySymbol: ({ currency }: { currency: string }) => <i data-currency={currency} />,
}));

beforeEach(() => {
  state.showDash = false;
});

describe('PriceAmount', () => {
  it('shows the price and its currency', () => {
    const { container } = render(<PriceAmount amount={25} currency="SAR" />);
    expect(container.textContent?.trim()).toBe('25');
    expect(container.querySelector('[data-currency="SAR"]')).toBeTruthy();
  });

  it('shows a lone dash for a zero price when the store asks for one', () => {
    state.showDash = true;
    const { container } = render(<PriceAmount amount={0} currency="SAR" />);
    expect(container.textContent).toBe('-');
    expect(container.querySelector('[data-currency]')).toBeNull();
  });

  it('keeps a zero price as it is when the option is off', () => {
    const { container } = render(<PriceAmount amount={0} currency="SAR" />);
    expect(container.textContent?.trim()).toBe('0');
    expect(container.querySelector('[data-currency="SAR"]')).toBeTruthy();
  });

  it('keeps a real price as it is when the option is on', () => {
    state.showDash = true;
    const { container } = render(<PriceAmount amount="12.50" currency="SAR" />);
    expect(container.textContent?.trim()).toBe('12.50');
  });
});
