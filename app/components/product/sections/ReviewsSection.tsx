import { SallaComments } from '@salla.sa/twilight-components-react/comments';
import { RenderWhenVisible } from '@salla.sa/twilight-theme-engine/common';
import { useComments } from '@salla.sa/twilight-theme-engine/hooks/useComments';
import { useTwilight } from '@salla.sa/twilight-theme-engine/providers';
import { RatingCard } from './RatingCard';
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
 * Reviews. The merchant block hook before them (`.s-before-reviews`, which the theme
 * editor's canvas uses to find the "customer reviews" part) is drawn by the layout, at
 * the place the reviews have by default, so it stays when this section is hidden.
 */
export function ReviewsSection({ product }: PdpSectionProps) {
  return <RatedReviews product={product} />;
}
