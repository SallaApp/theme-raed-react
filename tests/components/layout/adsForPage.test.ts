import { describe, it, expect } from 'vitest';
import type { Advertisement } from '@salla.sa/twilight-theme-engine/api/advertisement';
import { adsForPage } from '../../../app/components/layout/PageAdvertisements';

const ad = (id: number, pages?: string[]): Advertisement => ({ id, pages });

describe('adsForPage', () => {
  it('shows an ad set for the home page, which the API names store.home', () => {
    const ads = [ad(1, ['store.home'])];
    expect(adsForPage(ads, 'index')).toEqual(ads);
  });

  it('still matches an ad stored under the engine page id', () => {
    const ads = [ad(1, ['index'])];
    expect(adsForPage(ads, 'index')).toEqual(ads);
  });

  it('shows ads for every page, and only the matching page-specific ones', () => {
    const all = ad(1, ['all']);
    const home = ad(2, ['store.home']);
    const cart = ad(3, ['cart.show']);
    expect(adsForPage([all, home, cart], 'index')).toEqual([all, home]);
    expect(adsForPage([all, home, cart], 'cart')).toEqual([all, cart]);
  });

  it('maps the product and customer pages to their Twig names', () => {
    const product = ad(1, ['product.show']);
    const orders = ad(2, ['store.myorders']);
    expect(adsForPage([product, orders], 'product.single')).toEqual([product]);
    expect(adsForPage([product, orders], 'customer.orders.index')).toEqual([orders]);
  });

  it('keeps the API order and does not repeat an ad listed under both names', () => {
    const both = ad(1, ['index', 'store.home']);
    const other = ad(2, ['store.home']);
    expect(adsForPage([both, other], 'index')).toEqual([both, other]);
  });

  it('shows nothing on an unknown page, or for an ad without pages', () => {
    expect(adsForPage([ad(1, ['store.home']), ad(2)], 'unknown.page')).toEqual([]);
    expect(adsForPage([ad(1, ['store.home'])], undefined)).toEqual([]);
  });
});
