import { useEffect, useState } from 'react';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';
import { TestimonialsCarousel, type TestimonialItem } from '../common';

/** One row of the SDK `reviews` endpoint (what `<salla-reviews>` renders). */
interface StoreReview {
  name?: string;
  avatar?: string;
  /** HTML: `<salla-reviews>` sets it through `innerHTML`. */
  content?: string;
  stars?: number | string;
}

/** Same request `<salla-reviews>` sends with the engine `Testimonials` defaults. */
const REVIEW_PARAMS = { limit: 10, sort: 'latest', type: 'store', hide_customer_info: 0 };

/** The review's HTML as plain text, so it reaches the card as text, never markup. */
function htmlToText(html: string): string {
  return new DOMParser().parseFromString(html, 'text/html').body.textContent?.trim() ?? '';
}

function toItem(review: StoreReview): TestimonialItem {
  return {
    name: review.name,
    avatar: review.avatar,
    text: review.content ? htmlToText(review.content) : '',
    stars: Number(review.stars ?? 0),
  };
}

/**
 * The store reviews under a category listing, in the home page's
 * {@link TestimonialsCarousel} instead of the engine `Testimonials`
 * (`<salla-reviews>`, a centred Swiper with one wide slide). It asks the SDK
 * for the same reviews the web component did, and renders nothing until some
 * arrive, or when the store has none.
 */
export function CategoryTestimonials() {
  const { t } = useTranslation();
  const [items, setItems] = useState<TestimonialItem[]>([]);

  useEffect(() => {
    const salla = window.salla;
    if (!salla) return;
    let alive = true;
    Promise.resolve(salla.onReady?.())
      .then(() => salla.api.request('reviews', { params: REVIEW_PARAMS }, 'get'))
      .then((response) => {
        const reviews = (response as { data?: StoreReview[] } | undefined)?.data;
        if (alive && Array.isArray(reviews)) setItems(reviews.map(toItem));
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
      <TestimonialsCarousel
        items={items}
        title={t('blocks.home.testimonials', 'Customer reviews')}
        className=""
      />
    </section>
  );
}
