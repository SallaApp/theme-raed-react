import { Pulse } from '@salla.sa/twilight-components-react';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';

/** As many as fit on desktop. */
const CARDS = [0, 1, 2];

/**
 * The reviews row while its reviews load: the title and cards of
 * {@link TestimonialsCarousel}, at the height of a one-line review, so the block
 * keeps its place instead of vanishing and coming back in view.
 */
export function TestimonialsSkeleton({ title }: { title?: string }) {
  const { t } = useTranslation();

  return (
    <div className="s-testimonials container" aria-busy="true">
      <div className="scroll-carousel">
        <div className="scroll-carousel__head">
          <div className="scroll-carousel__heading">
            <h2 className="s-testimonials__title">
              {title || t('blocks.home.testimonials', 'Customer reviews')}
            </h2>
          </div>
        </div>
        <div className="scroll-carousel__track hide-scroll" aria-hidden="true">
          {CARDS.map((card) => (
            <div key={card} className="testimonial-card">
              <div className="testimonial-card__head">
                <Pulse className="h-5 w-24 lg:h-6" />
              </div>
              <div className="testimonial-card__text">
                <Pulse className="h-7 w-3/4" />
              </div>
              <div className="testimonial-card__person">
                <Pulse className="h-11 w-11 shrink-0 !rounded-full" />
                <Pulse className="h-4 w-24" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
