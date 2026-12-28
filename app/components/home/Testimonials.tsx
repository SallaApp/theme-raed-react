import { memo } from 'react';
import { useStore } from '@salla.sa/twilight-theme-engine/hooks/useStore';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';
import { TestimonialsCarousel, TestimonialsSkeleton } from '../common';
import { useStoreReviews } from '../../hooks/useStoreReviews';
import { reviewParams, reviewSchema, type ReviewBlockSettings } from '../../lib/storeReviews';

export interface TestimonialsProps {
  data: ReviewBlockSettings & {
    title?: string;
    display_all_url?: string;
    [key: string]: unknown;
  };
}

/**
 * `testimonial` home block — the store's own reviews, in the same
 * {@link TestimonialsCarousel} as `custom-testimonials`, instead of the engine
 * `Testimonials` (`<salla-reviews>`, a centred Swiper with one wide slide).
 * Sends the request the web component sent for the block's settings, holds the
 * block's place with {@link TestimonialsSkeleton} until the answer arrives, renders
 * nothing when there are no reviews, and keeps the review JSON-LD and the "View All" link to the testimonials page.
 */
export const Testimonials = memo(function Testimonials({ data }: TestimonialsProps) {
  const { t } = useTranslation();
  const store = useStore();
  const { items, isLoading } = useStoreReviews(reviewParams(data));

  if (isLoading) return <TestimonialsSkeleton title={data.title} />;
  if (!items.length) return null;

  return (
    <>
      <script
        type="application/ld+json"
        // JSON only, with `<` escaped: see reviewSchema.
        dangerouslySetInnerHTML={{ __html: reviewSchema(items, store) }}
      />
      <TestimonialsCarousel
        items={items}
        title={data.title || t('blocks.home.testimonials', 'Customer reviews')}
        // `<salla-reviews>` links to the store's testimonials page whatever the
        // URL is, so the setting only says whether to show the link.
        displayAllUrl={data.display_all_url ? '/testimonials' : undefined}
      />
    </>
  );
});
