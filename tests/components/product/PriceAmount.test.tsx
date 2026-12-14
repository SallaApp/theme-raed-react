import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from '@testing-library/react';
import { PriceAmount } from '../../../app/components/product/PriceAmount';

const state = { showDash: false, arabic: false };

vi.mock('@salla.sa/twilight-theme-engine/providers', () => ({
  useTwilight: () => ({
    store: {
      settings: {
        arabic_numbers_enabled: state.arabic,
        product: { show_price_as_dash: state.showDash },
      },
    },
  }),
}));

vi.mock('@salla.sa/twilight-theme-engine/common', () => ({
  CurrencySymbol: ({ currency }: { currency: string }) => <i data-currency={currency} />,
}));

beforeEach(() => {
  state.showDash = false;
  state.arabic = false;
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

  it('writes the price in Arabic numerals when the store turns them on, like its cards', () => {
    state.arabic = true;
    const { container } = render(<PriceAmount amount="59.50" currency="SAR" />);
    expect(container.textContent?.trim()).toBe('٥٩٫٥٠');
    expect(container.querySelector('[data-currency="SAR"]')).toBeTruthy();
  });

  it('keeps Western digits when the store leaves Arabic numerals off', () => {
    const { container } = render(<PriceAmount amount={59} currency="SAR" />);
    expect(container.textContent?.trim()).toBe('59');
  });

  it('still shows a lone dash for a zero price with Arabic numerals on', () => {
    state.showDash = true;
    state.arabic = true;
    const { container } = render(<PriceAmount amount={0} currency="SAR" />);
    expect(container.textContent).toBe('-');
  });
});
