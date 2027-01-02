import { Suspense, useCallback, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ProductCardSkeleton,
  ProductsListSkeleton,
  SallaProductsList,
} from '@salla.sa/twilight-components-react';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';
import {
  parseNextPageToken,
  product,
  type ProductsListSource,
} from '@salla.sa/twilight-theme-engine/api/product';
import type { Product } from '@salla.sa/twilight-theme-engine/types';
import { ProductCard } from '../product';
import { useProductCardLayout, type ProductCardLayout } from '../../hooks/useProductCardLayout';

/** How the block lists products: everything as the customer scrolls, or a fixed few. */
export type StoreTabsDisplay = 'auto' | 'limited';

export interface StoreDiscountsTabsProps {
  data: {
    /** `display` dropdown: `auto` or `limited` (string, `{value}`, or a list of those). */
    display?: unknown;
    /** `limit` dropdown: 4 or 6, read only when `display` is `limited`. */
    limit?: unknown;
    [key: string]: unknown;
  };
}

type TabKey = 'store' | 'discounts';

interface Tab {
  key: TabKey;
  source: ProductsListSource;
  label: string;
  title: string;
}

/** The limits the merchant can pick; anything else falls back to the first. */
const LIMITS = [4, 6] as const;

/** A dropdown's value as the dashboard may send it: a scalar, `{value}`, or a list of those. */
function pickerValue(raw: unknown): string {
  const first = Array.isArray(raw) ? raw[0] : raw;
  if (first && typeof first === 'object') {
    const value = (first as { value?: unknown }).value;
    return value === undefined || value === null ? '' : String(value);
  }
  return first === undefined || first === null ? '' : String(first);
}

/** The block's display mode. Limited unless the merchant chose auto-loading. */
export function storeTabsDisplay(raw: unknown): StoreTabsDisplay {
  return pickerValue(raw) === 'auto' ? 'auto' : 'limited';
}

/** How many products a limited block shows: 4 or 6. */
export function storeTabsLimit(raw: unknown): number {
  const limit = Number(pickerValue(raw));
  return (LIMITS as readonly number[]).includes(limit) ? limit : LIMITS[0];
}

/**
 * One tab's products. Keyed by tab and display mode, so switching tabs starts a
 * fresh list (and a fresh page cursor) rather than appending to the other tab's.
 */
function TabProducts({
  source,
  display,
  limit,
  layout,
}: {
  source: ProductsListSource;
  display: StoreTabsDisplay;
  limit: number;
  layout: ProductCardLayout;
}) {
  const { t } = useTranslation();
  const nextRef = useRef<string | null>(null);
  const auto = display === 'auto';

  const loader = useCallback(async () => {
    if (!auto) return product.list({ source, perPage: limit });
    const result = await product.list({ source, ...parseNextPageToken(nextRef.current) });
    nextRef.current = result.next;
    return result;
  }, [auto, source, limit]);

  return (
    <Suspense fallback={<ProductsListSkeleton />}>
      <SallaProductsList<Product>
        loader={loader}
        // `once` loads the first page and stops; `infinite` keeps loading as the end scrolls in.
        mode={auto ? 'infinite' : 'once'}
        itemsClassName={`s-products-list-${layout}-cards`}
        // Without a skeleton the server renders `<salla-loading>`, which hydrates badly (React #418).
        skeleton={<ProductCardSkeleton />}
        skeletonType="item"
        skeletonCount={auto ? 8 : limit}
        empty={<></>}
        end={
          auto ? (
            <p className="store-discounts-tabs__end">
              {t('blocks.home.store_tabs.no_more', 'No more products to show')}
            </p>
          ) : undefined
        }
        t={(key, fallback) => t(key, fallback || key)}
      >
        {(items) =>
          (auto ? items : items.slice(0, limit)).map((item) => (
            <ProductCard key={item.id} product={item} layout={layout} />
          ))
        }
      </SallaProductsList>
    </Suspense>
  );
}

/**
 * `store-discounts-tabs` home block (`home.store-discounts-tabs` in `twilight.json`):
 * two tabs, المتجر (the store's newest products) and تخفيضات (products on sale,
 * the API's `offers` source), each with its title over a product grid.
 *
 * The merchant picks how the grid fills (`display`): auto-loading lists every
 * product as the customer scrolls and says so at the end; limited shows the
 * first 4 or 6 (`limit`).
 *
 * The discounts tab shows only once the store is known to have a product on
 * sale, so a store without discounts gets no empty tab.
 *
 * Keeps the FeaturedProducts tab class names (`tabs`, `tab-trigger`,
 * `is-active`); `04-components/home-blocks.scss` styles them as an underlined
 * tab bar under `.s-block--store-discounts-tabs`.
 */
export function StoreDiscountsTabs({ data }: StoreDiscountsTabsProps) {
  const { t } = useTranslation();
  const layout = useProductCardLayout();
  const display = storeTabsDisplay(data.display);
  const limit = storeTabsLimit(data.limit);
  const [active, setActive] = useState<TabKey>('store');

  // One product is enough to know whether the discounts tab has anything to show.
  const { data: onSale } = useQuery(product.queries.list({ source: 'offers', perPage: 1 }));
  const hasDiscounts = (onSale?.items.length ?? 0) > 0;

  const tabs: Tab[] = [
    {
      key: 'store',
      source: 'latest',
      label: t('blocks.home.store_tabs.store', 'Store'),
      title: t('blocks.home.store_tabs.store_title', 'Latest products'),
    },
    ...(hasDiscounts
      ? [
          {
            key: 'discounts' as const,
            source: 'offers' as const,
            label: t('blocks.home.store_tabs.discounts', 'Discounts'),
            title: t('blocks.home.store_tabs.discounts_title', 'Discounted products'),
          },
        ]
      : []),
  ];
  const current = tabs.find((tab) => tab.key === active) ?? tabs[0];

  return (
    <>
      <div className="tabs" role="tablist">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            role="tab"
            id={`store-tab-${tab.key}`}
            aria-selected={current.key === tab.key}
            onClick={() => setActive(tab.key)}
            className={`tab-trigger ${current.key === tab.key ? 'is-active' : ''}`}
          >
            <i className="sicon-store2" aria-hidden="true" />
            <span className="s-button-text">{tab.label}</span>
          </button>
        ))}
      </div>

      <div role="tabpanel" aria-labelledby={`store-tab-${current.key}`}>
        <div className="s-block__title">
          <h2>{current.title}</h2>
        </div>
        <TabProducts
          key={`${current.key}-${display}-${limit}`}
          source={current.source}
          display={display}
          limit={limit}
          layout={layout}
        />
      </div>
    </>
  );
}
