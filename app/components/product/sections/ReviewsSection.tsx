import { SallaReviewsSummary } from '@salla.sa/twilight-components-react/reviews-summary';
import { SallaComments } from '@salla.sa/twilight-components-react/comments';
import { SallaRatingStars } from '@salla.sa/twilight-components-react/rating-stars';
import { RenderWhenVisible } from '@salla.sa/twilight-theme-engine/common';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';
import { useComments } from '@salla.sa/twilight-theme-engine/hooks/useComments';
import { useTwilight } from '@salla.sa/twilight-theme-engine/providers';
import { BlockHookSlot } from '../../common';
import { BELOW_FOLD_ROOT_MARGIN } from './RelatedSection';
import type { PdpSectionProps } from './types';

/** The product's reviews, when the store shows ratings on the product page. */
export function ProductReviews({ productId }: { productId: number }) {
  const { store } = useTwilight();
  const { commentsKey } = useComments();
  if (!store.settings?.rating?.show_on_product) return null;
  return (
    // `estimatedHeight="0"`: `RenderWhenVisible` hard-codes `min-height` and never
    // clears it, so a reserved height would leave a gap when there are no reviews.
    // `hideWhenEmpty`: with no comments and no form, the block hides instead of
    // leaving its padded empty frame.
    <RenderWhenVisible
      rootMargin={BELOW_FOLD_ROOT_MARGIN}
      estimatedHeight="0px"
      className="s-block--full-bg"
      // Anchor the summary's rating link scrolls to (STD-18810 AC2).
      id="pdp-reviews"
    >
      <SallaComments
        key={commentsKey}
        itemId={productId}
        type={'product' as never}
        hideWhenEmpty
      />
    </RenderWhenVisible>
  );
}

/** The score beside the reviews, with the SDK's breakdown when the store shows one. */
function RatingCard({ product }: { product: PdpSectionProps['product'] }) {
  const { t } = useTranslation();
  const { store } = useTwilight();
  const rating = store.settings?.rating as { show_rating_summary?: boolean } | undefined;
  const write = () =>
    document.querySelector<HTMLTextAreaElement>('#pdp-reviews salla-comment-form textarea')?.focus();

  return (
    <aside className="pdp-rating-card" data-testid="pdp-rating-card">
      <b className="text-lg">{t('pages.products.overall_rating')}</b>
      {/* The SDK's summary draws the score itself when the store shows it. */}
      {!rating?.show_rating_summary && (
        <>
          <span className="pdp-rating-card__score">{Number(product.rating!.stars).toFixed(1)}</span>
          <SallaRatingStars value={product.rating!.stars} reviews={product.rating!.count} />
        </>
      )}
      <SallaReviewsSummary itemId={product.id} />
      <button type="button" className="pdp-rating-card__write" onClick={write}>
        {t('pages.products.write_review')}
      </button>
    </aside>
  );
}

/** The design's two columns: the rating card, then the written reviews. */
function RatedReviews({ product }: { product: PdpSectionProps['product'] }) {
  const { store } = useTwilight();
  const { commentsKey } = useComments();
  if (!store.settings?.rating?.show_on_product) return null;
  const rated = Boolean(product.rating?.count);
  return (
    <RenderWhenVisible
      rootMargin={BELOW_FOLD_ROOT_MARGIN}
      estimatedHeight="0px"
      className="s-block--full-bg"
      // Anchor the summary's rating link scrolls to (STD-18810 AC2).
      id="pdp-reviews"
    >
      <div className={`container pdp-reviews${rated ? ' pdp-reviews--rated' : ''}`}>
        {rated && <RatingCard product={product} />}
        <SallaComments
          key={commentsKey}
          itemId={product.id}
          type={'product' as never}
          hideTitle
          hideWhenEmpty
        />
      </div>
    </RenderWhenVisible>
  );
}

/**
 * Reviews, after the merchant block hook the theme editor's canvas uses to find the
 * "customer reviews" part (`.s-before-reviews`).
 */
export function ReviewsSection({ product, scope }: PdpSectionProps) {
  return (
    <>
      {/* App-block hook `product.single.before_customer_reviews` */}
      <BlockHookSlot
        name="product.single.before_customer_reviews"
        wrapper="s-before-reviews"
        scope={scope}
      />
      <RatedReviews product={product} />
    </>
  );
}
