import type { PdpSectionKey } from '../../../lib/pdpSections';
import { DeliverySection } from './DeliverySection';
import { GallerySection } from './GallerySection';
import { InstallmentsSection } from './InstallmentsSection';
import { OffersSection } from './OffersSection';
import { PurchaseSection } from './PurchaseSection';
import { RelatedSection } from './RelatedSection';
import { ReviewsSection } from './ReviewsSection';
import { SavingsSection } from './SavingsSection';
import { SummarySection } from './SummarySection';
import type { PdpSectionComponent } from './types';

/**
 * The component each product page section key draws with. A key with no component
 * yet (its story is not built) draws nothing, and takes no divider.
 */
export const PDP_SECTION_COMPONENTS: Partial<Record<PdpSectionKey, PdpSectionComponent>> = {
  gallery: GallerySection,
  summary: SummarySection,
  installments: InstallmentsSection,
  savings: SavingsSection,
  delivery: DeliverySection,
  purchase: PurchaseSection,
  offers: OffersSection,
  reviews: ReviewsSection,
  related: RelatedSection,
};

export { ProductSectionsLayout } from './ProductSectionsLayout';
export { DesktopStickyBar } from './DesktopStickyBar';
export { ProductReviews } from './ReviewsSection';
export { RelatedProducts, BELOW_FOLD_ROOT_MARGIN } from './RelatedSection';
export type { PdpSectionProps, PdpSectionComponent } from './types';
