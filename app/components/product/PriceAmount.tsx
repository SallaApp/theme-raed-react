import { CurrencySymbol } from '@salla.sa/twilight-theme-engine/common';
import { useTwilight } from '@salla.sa/twilight-theme-engine/providers';
import { isZeroPrice } from '../../lib/priceDash';

/** The store's "show a dash instead of a zero price" option. */
export function useShowPriceAsDash(): boolean {
  const { store } = useTwilight();
  return Boolean(store?.settings?.product?.show_price_as_dash);
}

/**
 * A product price and its currency symbol, or "-" alone for a zero price when
 * the store asks for a dash (see `lib/priceDash.ts`).
 */
export function PriceAmount({ amount, currency }: { amount: unknown; currency: string }) {
  const showDash = useShowPriceAsDash();
  if (showDash && isZeroPrice(amount)) return <>-</>;
  return (
    <>
      {String(amount ?? '')} <CurrencySymbol currency={currency} />
    </>
  );
}
