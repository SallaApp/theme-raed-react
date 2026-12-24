import { SallaComments } from '@salla.sa/twilight-components-react/comments';
import { RenderWhenVisible } from '@salla.sa/twilight-theme-engine/common';
import { useComments } from '@salla.sa/twilight-theme-engine/hooks/useComments';
import { useTwilight } from '@salla.sa/twilight-theme-engine/providers';
import { ProductRatingCard } from '@salla.sa/twilight-theme-engine/product';
import type { Product } from '@salla.sa/twilight-theme-engine/types';
import { BELOW_FOLD_ROOT_MARGIN } from './RelatedSection';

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
function RatedReviews({ product }: { product: Product }) {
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
        {rated && <ProductRatingCard product={product} />}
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

/** The reviews of the new design. */
export function ReviewsSection({ product }: { product: Product }) {
  return <RatedReviews product={product} />;
}
