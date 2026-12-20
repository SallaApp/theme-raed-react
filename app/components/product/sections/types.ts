import type { ComponentType } from 'react';
import type { BlockScope } from '@salla.sa/twilight-theme-engine/api/home';
import type { ProductPageProps } from '@salla.sa/twilight-theme-engine/routes/product';
import type { Product } from '@salla.sa/twilight-theme-engine/types';

/** What every product page section is drawn from. */
export interface PdpSectionProps {
  /** Sections drawn right under the summary's price (installments, savings). */
  afterPrice?: import('react').ReactNode;
  /** The live product: price, stock and SKU follow the selected options. */
  product: Product;
  /** The product as the page loaded it (the header keeps its unit price, as on Twig). */
  initialProduct: Product;
  page: ProductPageProps['page'];
  /** The merchant blocks' scope on this page. */
  scope: BlockScope;
  /** The section's own fields, as saved in the theme editor; empty for the defaults. */
  config: Record<string, unknown>;
}

export type PdpSectionComponent = ComponentType<PdpSectionProps>;

/**
 * A section renders `null` when it has nothing to show: its frame is then empty, and
 * the page draws neither it nor a divider for it (`.pdp-section:empty`, product.scss).
 */
