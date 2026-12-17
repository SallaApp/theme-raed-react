import { useState } from 'react';
import { HookSlot } from '@salla.sa/twilight-theme-engine/hooks';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';
import { RenderWhenVisible } from '@salla.sa/twilight-theme-engine/common';
import { BlockHookSlot } from '../../common';
import { ProductsSlider } from '../../home';
import type { PdpSectionProps } from './types';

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

/**
 * Similar products, between the merchant block hooks the theme editor's canvas uses
 * to find the "products recommendations" part (`.s-before-related`).
 */
export function RelatedSection({ product, scope }: PdpSectionProps) {
  const { t } = useTranslation();
  return (
    <>
      {/* App-block hook `product.single.before_product_recommendations` */}
      <BlockHookSlot
        name="product.single.before_product_recommendations"
        wrapper="s-before-related"
        scope={scope}
      />
      <RelatedProducts productId={product.id} title={t('pages.products.similar_products')} />
      {/* App-block hook `product.single.after_product_recommendations` */}
      <BlockHookSlot
        name="product.single.after_product_recommendations"
        wrapper="s-after-related"
        scope={scope}
      />
    </>
  );
}
