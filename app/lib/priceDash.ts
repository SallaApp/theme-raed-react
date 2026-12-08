/**
 * Zero prices under the store's "show a dash instead of a zero price" option
 * (`store.settings.product.show_price_as_dash`), as the Twig product card did
 * (`salla-product-card` `getPriceFormat`: no price or 0 shows "-").
 */

/** A price of zero: `0`, `"0"`, `"0.00"`. A missing price is not zero. */
export function isZeroPrice(amount: unknown): boolean {
  if (amount == null || amount === '') return false;
  return Number(amount) === 0;
}

/**
 * The product with a zero `price` taken out when the store shows a dash for
 * it: the engine `ProductCard` formats a missing price as "-" under that
 * option, but formats 0 as a price.
 */
export function withPriceDash<T extends { price?: unknown }>(product: T, showDash: boolean): T {
  if (!showDash || !isZeroPrice(product.price)) return product;
  return { ...product, price: null };
}
