import { describe, it, expect } from 'vitest';
import { showsAddProductToast } from '../../app/lib/addProductToast';

describe('showsAddProductToast', () => {
  it('is on when the merchant turned it on', () => {
    expect(showsAddProductToast({ enable_add_product_toast: true })).toBe(true);
  });

  it('is off only when the merchant turned it off', () => {
    expect(showsAddProductToast({ enable_add_product_toast: false })).toBe(false);
  });

  // dubabies.com never saved its settings: the enhanced toast showed, and so did the engine's
  // plain one, which reads a missing value as off.
  it('Regression: is on for a store that never saved the setting, as twilight.json defaults it', () => {
    expect(showsAddProductToast({})).toBe(true);
    expect(showsAddProductToast(undefined)).toBe(true);
    expect(showsAddProductToast(null)).toBe(true);
  });
});
