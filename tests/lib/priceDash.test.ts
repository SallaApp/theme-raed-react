import { describe, it, expect } from 'vitest';
import { isZeroPrice, withPriceDash } from '../../app/lib/priceDash';

describe('isZeroPrice', () => {
  it('is true for zero in any of the shapes the API sends', () => {
    expect(isZeroPrice(0)).toBe(true);
    expect(isZeroPrice('0')).toBe(true);
    expect(isZeroPrice('0.00')).toBe(true);
  });

  it('is false for a real price or a missing one', () => {
    expect(isZeroPrice(15)).toBe(false);
    expect(isZeroPrice('0.5')).toBe(false);
    expect(isZeroPrice(null)).toBe(false);
    expect(isZeroPrice(undefined)).toBe(false);
    expect(isZeroPrice('')).toBe(false);
  });
});

describe('withPriceDash', () => {
  it('takes out a zero price when the store shows a dash', () => {
    expect(withPriceDash({ id: 1, price: 0 }, true)).toEqual({ id: 1, price: null });
  });

  it('keeps the product as it is otherwise', () => {
    const zero = { id: 1, price: 0 };
    const priced = { id: 2, price: 30 };
    expect(withPriceDash(zero, false)).toBe(zero);
    expect(withPriceDash(priced, true)).toBe(priced);
  });
});
