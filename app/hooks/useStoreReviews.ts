import { useEffect, useState } from 'react';
import type { TestimonialItem } from '../components/common/TestimonialsCarousel';
import { toTestimonialItem, type ReviewParams, type StoreReview } from '../lib/storeReviews';

/**
 * The store's reviews from the SDK `reviews` endpoint (the request
 * `<salla-reviews>` sends), as carousel items. Empty until they arrive, and
 * stays empty when the store has none or the request fails. Client only: the
 * SDK is `window.salla`.
 */
export function useStoreReviews(params: ReviewParams): TestimonialItem[] {
  const [items, setItems] = useState<TestimonialItem[]>([]);
  const { limit, sort, type, hide_customer_info } = params;

  useEffect(() => {
    const salla = window.salla;
    if (!salla) return;
    let alive = true;
    Promise.resolve(salla.onReady?.())
      .then(() =>
        salla.api.request('reviews', { params: { limit, sort, type, hide_customer_info } }, 'get')
      )
      .then((response) => {
        const reviews = (response as { data?: StoreReview[] } | undefined)?.data;
        if (alive && Array.isArray(reviews)) setItems(reviews.map(toTestimonialItem));
      })
      .catch(() => {
        // No reviews block is better than a broken one; the page still works.
      });
    return () => {
      alive = false;
    };
  }, [limit, sort, type, hide_customer_info]);

  return items;
}
