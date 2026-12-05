import { useEffect, useState } from 'react';
import { useStore } from '@salla.sa/twilight-theme-engine/hooks/useStore';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';
import { TestimonialsCarousel, type TestimonialItem } from '../common';
import { reviewSchema, toTestimonialItem, type StoreReview } from '../../lib/storeReviews';

/** Same request `<salla-reviews>` sends with the engine `Testimonials` defaults. */
const REVIEW_PARAMS = { limit: 10, sort: 'latest', type: 'store', hide_customer_info: 0 };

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
  const [items, setItems] = useState<TestimonialItem[]>([]);

  useEffect(() => {
    const salla = window.salla;
    if (!salla) return;
    let alive = true;
    Promise.resolve(salla.onReady?.())
      .then(() => salla.api.request('reviews', { params: REVIEW_PARAMS }, 'get'))
      .then((response) => {
        const reviews = (response as { data?: StoreReview[] } | undefined)?.data;
        if (alive && Array.isArray(reviews)) setItems(reviews.map(toTestimonialItem));
      })
      .catch(() => {
        // No reviews block is better than a broken one; the listing still works.
      });
    return () => {
      alive = false;
    };
  }, []);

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
