import { HookSlot } from '@salla.sa/twilight-theme-engine/hooks';
import { useTwilight } from '@salla.sa/twilight-theme-engine/providers';
import { ProductDetails } from '../ProductDetails';
import type { PdpSectionProps } from './types';

/**
 * Brand, title, rating and price, then the product's description and details as
 * `ProductDetails` draws them today. The live `product` (options change its
 * price and sale state); the classic layout keeps the loader product like Twig.
 */
export function SummarySection({ product, afterPrice }: PdpSectionProps) {
  const { theme } = useTwilight();
  return (
    <>
      <HookSlot name="product:details.start" />
      <ProductDetails
        product={product}
        showTags={theme.settings.show_tags}
        designOrder
        afterPrice={afterPrice}
      />
      <HookSlot name="product:details.end" />
    </>
  );
}
