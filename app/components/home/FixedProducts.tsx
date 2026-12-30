import { Suspense } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ProductCardSkeleton, Pulse } from '@salla.sa/twilight-components-react';
import { Link } from '@salla.sa/twilight-theme-engine/common';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';
import { useTwilight } from '@salla.sa/twilight-theme-engine/providers';
import type { ProductsListSource } from '@salla.sa/twilight-theme-engine/api/product';
import { ProductCard } from '../product';
import { blockLimit } from '../../lib/blockLimit';
import { blockProductsQuery } from '../../lib/firstBlockProducts';
import { showsDisplayAll } from '../../lib/displayAll';
import { useHydrated } from '../../hooks/useHydrated';
import { useProductCardLayout } from '../../hooks/useProductCardLayout';

export interface FixedProductsProps {
  data: {
    products: { source: ProductsListSource; source_value?: number[] | null };
    title?: string;
    limit?: number | string;
    display_all_url?: string | null;
    key?: string | null;
    isVertical?: boolean;
    position?: number;
    [key: string]: unknown;
  };
}

/** Cards to hold room for when the block has no limit, as the SDK placeholder does. */
const DEFAULT_PLACEHOLDERS = 4;

/** Server-rendered cards: the grid's widest row. */
const SERVER_CARDS = 5;

const listClassName = (isVertical: boolean) =>
  's-products-list-wrapper ' +
  (isVertical ? 's-products-list-vertical-cards' : 's-products-list-horizontal-cards');

/** One card's room in the list while its product loads. */
function CardPlaceholder({ isVertical }: { isVertical: boolean }) {
  if (isVertical) return <ProductCardSkeleton />;
  return (
    <div className="s-product-card s-product-card-entry s-product-card-horizontal">
      <div className="s-product-card-image">
        <Pulse className="h-full w-full" />
      </div>
      <div className="s-product-card-content s-skeleton-product-card-content">
        <Pulse className="s-skeleton-text-line-lg" />
        <Pulse className="s-skeleton-text-line-sm" />
      </div>
    </div>
  );
}

/**
 * The block while its products load: its own title, card layout and number of cards.
 * The SDK's `FixedProductsSkeleton` is always 4 vertical cards, so a longer list grew
 * to several times that height in view and pushed the blocks under it off the screen.
 * Card heights: `.s-skeleton-product-card-content` in `04-components/home-blocks.scss`.
 */
function FixedProductsPlaceholder({
  title,
  count,
  isVertical,
}: {
  title?: string;
  count: number;
  isVertical: boolean;
}) {
  return (
    <div className="s-fixed-products-loading" aria-busy="true">
      {title && (
        <div className="s-block__title">
          <div className="right-side">
            <h2>{title}</h2>
          </div>
        </div>
      )}
      <div className={listClassName(isVertical)}>
        {Array.from({ length: count }, (_, index) => (
          <CardPlaceholder key={index} isVertical={isVertical} />
        ))}
      </div>
    </div>
  );
}

/**
 * `fixed-products` home block (`s-block--fixed-products`).
 *
 * Fork of the engine block — identical markup and data flow, only swapped to the
 * theme's {@link ProductCard} wrapper so the grid here gets the same card
 * treatment as every other product list (solid add-to-cart button, wishlist
 * moved to the footer; see `04-components/product.scss`).
 * Registered in `app/router.tsx`.
 *
 * Unlike the engine block, it shows as many products as the merchant's `limit`,
 * not always the first 4.
 *
 * Upgrade notes: `FORKS.md`.
 */
export function FixedProducts({ data }: FixedProductsProps) {
  const { t } = useTranslation();
  const hydrated = useHydrated();

  const title = data.title;
  const limit = blockLimit(data.limit);
  const { theme } = useTwilight();
  // As Twig Raed, the merchant's switch decides: the API sends `isVertical: true` regardless.
  const isVertical =
    useProductCardLayout() === 'vertical' &&
    (theme?.settings?.vertical_fixed_products ?? data.isVertical ?? true);

  const { data: result, isLoading } = useQuery(blockProductsQuery(data));

  const products = result?.items ?? [];

  const placeholder = (
    <FixedProductsPlaceholder
      title={title}
      count={limit ?? DEFAULT_PLACEHOLDERS}
      isVertical={isVertical}
    />
  );

  if (isLoading) return placeholder;

  if (!products.length) return null;

  const displayAllUrl = showsDisplayAll(data.products.source, products.length, limit, result?.next)
    ? data.display_all_url
    : null;

  return (
    <Suspense fallback={placeholder}>
      {title && (
        <div className="s-block__title">
          <div className="right-side">
            <h2>{title}</h2>
          </div>
          {displayAllUrl && (
            <Link to={displayAllUrl} className="s-block__display-all">
              {t('blocks.home.display_all', 'View All')}
              <i className="sicon-arrow-left"></i>
            </Link>
          )}
        </div>
      )}
      <div className={listClassName(isVertical)}>
        {products.slice(0, limit).map((product, index) =>
          // The server renders the first row only, so its pictures don't compete with the rest.
          hydrated || index < SERVER_CARDS ? (
            <ProductCard
              key={product.id}
              product={product}
              layout={isVertical ? 'vertical' : 'horizontal'}
            />
          ) : (
            <CardPlaceholder key={product.id} isVertical={isVertical} />
          )
        )}
      </div>
    </Suspense>
  );
}
