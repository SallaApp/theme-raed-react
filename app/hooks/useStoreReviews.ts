import { useQuery } from '@tanstack/react-query';
import type { TestimonialItem } from '../components/common/TestimonialsCarousel';
import { toTestimonialItem, type ReviewParams, type StoreReview } from '../lib/storeReviews';

/** Stable while there is no data, so consumers don't see a new array every render. */
const NO_REVIEWS: TestimonialItem[] = [];

async function fetchStoreReviews(params: ReviewParams): Promise<TestimonialItem[]> {
  const salla = window.salla;
  if (!salla) return NO_REVIEWS;
  await salla.onReady?.();
  const response = await salla.api.request('reviews', { params }, 'get');
  const reviews = (response as { data?: StoreReview[] } | undefined)?.data;
  return Array.isArray(reviews) ? reviews.map(toTestimonialItem) : NO_REVIEWS;
}

export interface StoreReviews {
  items: TestimonialItem[];
  /** The first answer for these settings is still on its way. */
  isLoading: boolean;
}

/**
 * The store's reviews from the SDK `reviews` endpoint (the request
 * `<salla-reviews>` sends), as carousel items. Cached per query, so the home
 * block and the category listing share one request for the same settings.
 * Empty until they arrive, while new settings load (never the reviews of the
 * previous ones), when the store has none, and when the request fails. Client
 * only: the SDK is `window.salla`, and the server render never runs the query.
 */
export function useStoreReviews(params: ReviewParams): StoreReviews {
  const { limit, sort, type, hide_customer_info } = params;
  const { data: items = NO_REVIEWS, isLoading } = useQuery({
    queryKey: ['store-reviews', limit, sort, type, hide_customer_info],
    queryFn: () => fetchStoreReviews({ limit, sort, type, hide_customer_info }),
    staleTime: 5 * 60 * 1000,
  });
  return { items, isLoading };
}
