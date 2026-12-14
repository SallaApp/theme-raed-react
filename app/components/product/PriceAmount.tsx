import { CurrencySymbol } from '@salla.sa/twilight-theme-engine/common';
import { useTwilight } from '@salla.sa/twilight-theme-engine/providers';
import { isZeroPrice } from '../../lib/priceDash';

/** The store's "show a dash instead of a zero price" option. */
export function useShowPriceAsDash(): boolean {
  const { store } = useTwilight();
  return Boolean(store?.settings?.product?.show_price_as_dash);
}

/** The store's "Arabic numerals" option (`useMoney` / `useNumber` read the same). */
function useArabicNumerals(): boolean {
  const { store } = useTwilight();
  return Boolean(store?.settings?.arabic_numbers_enabled);
}

/**
 * `59.50` as `٥٩٫٥٠`: Arabic-Indic digits and decimal mark, the way the engine's
 * `useMoney().format` writes a price on the product cards.
 */
export function toArabicPrice(value: string): string {
  return value.replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]).replace('.', '٫');
}

/**
 * A product price and its currency symbol, or "-" alone for a zero price when
 * the store asks for a dash (see `lib/priceDash.ts`).
 *
 * Digits follow the store's "Arabic numerals" setting, written the way the
 * engine's product card writes them (`useMoney().format`): ٥٩٫٥٠ rather than
 * 59.50, so the product page matches its cards.
 */
export function PriceAmount({ amount, currency }: { amount: unknown; currency: string }) {
  const showDash = useShowPriceAsDash();
  const arabic = useArabicNumerals();
  if (showDash && isZeroPrice(amount)) return <>-</>;
  const text = String(amount ?? '');
  const digits = arabic ? toArabicPrice(text) : text;
  return (
    <>
      {digits} <CurrencySymbol currency={currency} />
    </>
  );
}
