import type { Product } from '@salla.sa/twilight-theme-engine/types';

/**
 * What a block of the redesigned product page is drawn from.
 *
 * A block renders `null` when it has nothing to show: its frame is then empty, and
 * the page draws neither it nor a divider for it (`.pdp-section:empty`, pdp.scss).
 */
export interface PdpSectionProps {
  /** The live product: price, stock and SKU follow the selected options. */
  product: Product;
}
