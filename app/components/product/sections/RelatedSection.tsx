import { useState } from 'react';
import { HookSlot } from '@salla.sa/twilight-theme-engine/hooks';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';
import { RenderWhenVisible } from '@salla.sa/twilight-theme-engine/common';
import { ProductBrandCard, useRecentlyViewedIds } from '@salla.sa/twilight-theme-engine/product';
import type { Product } from '@salla.sa/twilight-theme-engine/types';
import { ProductsSlider } from '../../home';

/** Start below-the-fold fetches well before the section enters the viewport (CLS). */
export const BELOW_FOLD_ROOT_MARGIN = '800px 0px';

/**
 * "Similar products" slider. A separate component so `relatedCount` lives inside
 * the product's keyed tree and resets for free on every product → product
 * navigation, instead of needing a `useEffect` to reset it by hand.
 */
export function RelatedProducts({ productId, title }: { productId: number; title: string }) {
  // `null` until the related-products list resolves; `0` once we know there are
  // none — then the lazy `<section>` / `.container` wrapper is dropped entirely
  // rather than left empty in the DOM.
  const [relatedCount, setRelatedCount] = useState<number | null>(null);

  return (
    <>
      <HookSlot name="product:related.start" />
      {/* `estimatedHeight="0"`: `RenderWhenVisible` never clears min-height, and a
          reserved 320px is taller than the real ~174px mobile slider. Large
          `rootMargin` mounts early so the fetch + growth happen below the viewport. */}
      {relatedCount !== 0 && (
        <RenderWhenVisible rootMargin={BELOW_FOLD_ROOT_MARGIN} estimatedHeight="0px">
          <div className="container">
            <ProductsSlider
              data={{
                products: { source: 'related', source_value: productId },
                title,
                display_all_url: '',
              }}
              onResolve={setRelatedCount}
            />
          </div>
        </RenderWhenVisible>
      )}
      <HookSlot name="product:related.end" />
    </>
  );
}

/** The store's best selling products. */
function BestSellers({ title }: { title: string }) {
  const [count, setCount] = useState<number | null>(null);
  if (count === 0) return null;
  return (
    <RenderWhenVisible rootMargin={BELOW_FOLD_ROOT_MARGIN} estimatedHeight="0px">
      <div className="container">
        <ProductsSlider
          data={{ products: { source: 'sales' }, title, display_all_url: '' }}
          onResolve={setCount}
        />
      </div>
    </RenderWhenVisible>
  );
}

function RecentlyViewed({ productId, title }: { productId: number; title: string }) {
  const ids = useRecentlyViewedIds(productId);
  if (!ids.length) return null;
  return (
    <RenderWhenVisible rootMargin={BELOW_FOLD_ROOT_MARGIN} estimatedHeight="0px">
      <div className="container" data-testid="pdp-recently-viewed">
        <ProductsSlider
          data={{
            products: { source: 'selected', source_value: ids },
            title,
            display_all_url: '',
          }}
        />
      </div>
    </RenderWhenVisible>
  );
}

/** The brand, similar products, best sellers and the recently viewed ones. */
export function RelatedSection({ product }: { product: Product }) {
  const { t } = useTranslation();
  return (
    <>
      <ProductBrandCard brand={product.brand} />
      <RelatedProducts productId={product.id} title={t('pages.products.similar_products')} />
      <BestSellers title={t('pages.products.best_sellers')} />
      <RecentlyViewed productId={product.id} title={t('pages.products.recently_viewed')} />
    </>
  );
}
