import { useStore } from '@salla.sa/twilight-theme-engine/hooks/useStore';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';
import { TestimonialsCarousel } from '../common';
import { useStoreReviews } from '../../hooks/useStoreReviews';
import { reviewParams, reviewSchema } from '../../lib/storeReviews';

/** Same request `<salla-reviews>` sends with the engine `Testimonials` defaults. */
const REVIEW_PARAMS = reviewParams();

/**
 * The store reviews under a category listing, in the home page's
 * {@link TestimonialsCarousel} instead of the engine `Testimonials`
 * (`<salla-reviews>`, a centred Swiper with one wide slide). It asks the SDK
 * for the same reviews the web component did, and renders nothing until some
 * arrive, or when the store has none. Also renders the reviews' JSON-LD,
 * which the web component used to add.
 */
export function CategoryTestimonials() {
  const { t } = useTranslation();
  const store = useStore();
  const { items } = useStoreReviews(REVIEW_PARAMS);

  if (!items.length) return null;

  return (
    <section className="s-category-testimonials">
      <script
        type="application/ld+json"
        // JSON only, with `<` escaped: see reviewSchema.
        dangerouslySetInnerHTML={{ __html: reviewSchema(items, store) }}
      />
      <TestimonialsCarousel
        items={items}
        title={t('blocks.home.testimonials', 'Customer reviews')}
        className=""
      />
    </section>
  );
}
