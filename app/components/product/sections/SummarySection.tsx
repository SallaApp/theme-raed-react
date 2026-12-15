import { HookSlot } from '@salla.sa/twilight-theme-engine/hooks';
import { useTwilight } from '@salla.sa/twilight-theme-engine/providers';
import { ProductDetails } from '../ProductDetails';
import type { PdpSectionProps } from './types';

/**
 * Brand, title, rating and price, then the product's description and details as
 * `ProductDetails` draws them today.
 */
export function SummarySection({ product, initialProduct }: PdpSectionProps) {
  const { theme } = useTwilight();
  return (
    <>
      <HookSlot name="product:details.start" />
      {/* Loader product: like Twig, the header price stays the unit price; only the SKU and barcode are live */}
      <ProductDetails
        product={initialProduct}
        sku={product.sku}
        barcode={product.barcode}
        showTags={theme.settings.show_tags}
      />
      <HookSlot name="product:details.end" />
    </>
  );
}
