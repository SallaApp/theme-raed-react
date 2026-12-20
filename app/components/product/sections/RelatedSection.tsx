import { useEffect, useState } from 'react';
import { useTwilight } from '@salla.sa/twilight-theme-engine/providers';
import { HookSlot } from '@salla.sa/twilight-theme-engine/hooks';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';
import { Link, RenderWhenVisible } from '@salla.sa/twilight-theme-engine/common';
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

/** The brand's story and page, when it has a description. */
function AboutBrand({ brand }: { brand: PdpSectionProps['product']['brand'] }) {
  if (!brand?.name || !brand.description) return null;
  return (
    <div className="container pdp-brand" data-testid="pdp-about-brand">
      {brand.logo && (
        <img className="h-16 w-16 rounded-lg object-contain" src={brand.logo} alt="" loading="lazy" />
      )}
      <h2 className="text-lg font-bold">{brand.name}</h2>
      <p className="text-sm text-gray-500">{brand.description.replace(/<[^>]*>/g, ' ')}</p>
      {brand.url && (
        <Link className="btn btn--outline-primary" to={brand.url}>
          {brand.name}
        </Link>
      )}
    </div>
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

/** Ids of the products this browser opened before, as the SDK records them. */
export function viewedProductIds(storeId: unknown, current: number): number[] {
  try {
    const stored = JSON.parse(window.localStorage.getItem(`s-viewed-products-${storeId}`) ?? '[]');
    return (Array.isArray(stored) ? stored : [])
      .map(Number)
      .filter((id) => id > 0 && id !== Number(current))
      .slice(0, 8);
  } catch {
    return [];
  }
}

function RecentlyViewed({ productId, title }: { productId: number; title: string }) {
  const { store } = useTwilight();
  const [ids, setIds] = useState<number[]>([]);
  // After mount: the list lives in the browser only.
  useEffect(() => setIds(viewedProductIds(store?.id, productId)), [store?.id, productId]);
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
      <AboutBrand brand={product.brand} />
      <RelatedProducts productId={product.id} title={t('pages.products.similar_products')} />
      <BestSellers title={t('pages.products.best_sellers')} />
      <RecentlyViewed productId={product.id} title={t('pages.products.recently_viewed')} />
      {/* App-block hook `product.single.after_product_recommendations` */}
      <BlockHookSlot
        name="product.single.after_product_recommendations"
        wrapper="s-after-related"
        scope={scope}
      />
    </>
  );
}
