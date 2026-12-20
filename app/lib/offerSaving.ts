/** A product offer as `offers/product/{id}` sends it (the parts the savings cards read). */
export interface ProductOffer {
  id: number;
  title: string;
  description?: string;
  type: string;
  details?: {
    discount_type?: string;
    discount_value?: number;
    max_discount_amount?: number;
    min_spend?: number;
    min_items?: number;
  } | null;
}

/**
 * What one unit of the product saves with an offer, or `null` when the offer doesn't
 * say (buy X get Y, tables, special prices) or one unit doesn't qualify for it.
 *
 * `fixedAmounts` is false when the shopper's currency isn't the store's: the offer's
 * own amounts are in the store's, so only percentages of the shown price hold.
 */
export function offerSaving(offer: ProductOffer, price: number, fixedAmounts = true): number | null {
  const details = offer.details;
  const value = Number(details?.discount_value);
  if (!details || !(value > 0) || !(price > 0)) return null;
  if (Number(details.min_items) > 1) return null;
  const minimum = Number(details.min_spend);
  if (minimum > 0 && (!fixedAmounts || price < minimum)) return null;

  const percentage =
    offer.type === 'percentage' ||
    ((offer.type === 'bank' || offer.type === 'fixed') && details.discount_type === 'percentage');
  const fixed =
    offer.type === 'fixed_amount' ||
    ((offer.type === 'bank' || offer.type === 'fixed') && details.discount_type === 'fixed');

  let saving: number;
  if (percentage) saving = (price * value) / 100;
  else if (fixed && fixedAmounts) saving = value;
  else return null;

  const cap = Number(details.max_discount_amount);
  if (cap > 0) {
    if (!fixedAmounts) return null;
    saving = Math.min(saving, cap);
  }
  return Math.round(Math.min(saving, price) * 100) / 100;
}
