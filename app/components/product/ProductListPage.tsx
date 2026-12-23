import { useState, useRef, useEffect, useMemo, useCallback, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useRouterState } from '@tanstack/react-router';
import { HookSlot } from '@salla.sa/twilight-theme-engine/hooks';
import { useStore } from '@salla.sa/twilight-theme-engine/hooks/useStore';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';
import { useNavigate, useLocation, useTwilight } from '@salla.sa/twilight-theme-engine/providers';
import { sortOptions, onSallaEvent } from '@salla.sa/twilight-theme-engine/utils';
import {
  Breadcrumb,
  NoContent,
  ProductCardSkeleton,
  RenderWhenVisible,
} from '@salla.sa/twilight-theme-engine/common';
import { SallaFilters } from '@salla.sa/twilight-components-react/filters';
import {
  ItemsList,
  ReviewItemSkeleton,
  type ItemsLoaderFn,
} from '@salla.sa/twilight-components-react';
import { useReorderButtons } from '@salla.sa/twilight-theme-engine/home';
import { product, parseNextPageToken } from '@salla.sa/twilight-theme-engine/api/product';
import type { ProductListLoaderData } from '@salla.sa/twilight-theme-engine/routes/product-listing';
import type { Product } from '@salla.sa/twilight-theme-engine/types';
import { ProductCard } from './ProductCard';
import { BrandHeader } from './BrandHeader';
import { CategoryTestimonials } from './CategoryTestimonials';
import { useAppliedFilters } from '@salla.sa/twilight-theme-engine/routes/product-listing';
import type { ProductListFilters } from '@salla.sa/twilight-theme-engine/api/product';
import { BlockHookSlot, BottomSheet } from '../common';
import { useAppSafeAreaTop } from '../../hooks/useAppSafeAreaTop';
import { useCategoryBreadcrumbPage } from '../../hooks/useCategoryBreadcrumbPage';
import { useProductCardLayout } from '../../hooks/useProductCardLayout';
import { useScrollDirection } from '../../hooks/useScrollDirection';
import { dispatchProductsFetched } from '../../lib/productsFetched';
import {
  ChevronDownIcon,
  DashboardSquare01Icon,
  FilterHorizontalIcon,
  RightToLeftListBulletIcon,
} from '../icons';

type View = 'grid' | 'list';

/** localStorage-backed toolbar preference, read after mount to avoid SSR mismatch. */
function usePref<T extends string>(
  key: string,
  values: readonly T[],
  initial: T
): [T, (v: T) => void] {
  const [value, setValue] = useState<T>(initial);
  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(key) as T | null;
      // This fills the hook's own state from localStorage; no parent is
      // involved: see .react-doctor/false-positives.md.
      // react-doctor-disable-next-line react-doctor/no-pass-data-to-parent
      // A new key (or default) with nothing stored goes back to the default.
      setValue(stored && values.includes(stored) ? stored : initial);
    } catch {
      setValue(initial);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, initial]);
  const set = useCallback(
    (v: T) => {
      setValue(v);
      try {
        window.localStorage.setItem(key, v);
      } catch {
        /* private mode */
      }
    },
    [key]
  );
  return [value, set];
}

type CatalogTail = { items: Product[]; next: string | null };

/** ItemsList owns appended pages only while mounted. Seed them on the first
 * render of Back, before the router restores scroll against the list height. */
function useCatalogLoader(
  source: ProductListLoaderData['source'],
  selectedSort: string,
  products: Product[],
  next: string | null | undefined,
  filters: ProductListFilters | null,
  view: View
) {
  const client = useQueryClient();
  const entry = useRouterState({ select: (s) => s.location.state.__TSR_key });
  // Only reuse a tail for the same history entry and unchanged first page.
  // Keep first-page prices and availability fresh from the route loader.
  const key =
    entry && source.type === 'categories' && next
      ? JSON.stringify([
          entry, source.value, selectedSort, filters, view, next, products.map((p) => p.id),
        ])
      : null;
  const saved = useMemo(
    () => (key ? client.getQueryData<CatalogTail>(['raed-catalog', key]) : undefined),
    [client, key]
  );
  const tail = useRef<CatalogTail>(saved ?? { items: [], next: next ?? null });
  useEffect(() => {
    tail.current = saved ?? { items: [], next: next ?? null };
  }, [key, saved, next]);

  const loader = useCallback<ItemsLoaderFn<Product>>(async () => {
    const previous = tail.current;
    const { cursor, page } = parseNextPageToken(previous.next);
    const result = await product.list({
      source: source.type,
      sourceValue: source.value,
      ...(cursor && { cursor }),
      ...(page !== undefined && { page }),
      sort: selectedSort,
      ...(filters && { filterable: true, filters }),
    });
    // A response for an earlier filter or sort must not advance the new list.
    if (tail.current === previous) {
      tail.current = {
        items: key ? previous.items.concat(result.items) : [],
        next: result.next,
      };
      if (key) client.setQueryData(['raed-catalog', key], tail.current);
    }
    dispatchProductsFetched(result, source);
    return result;
  }, [client, key, source, selectedSort, filters]);

  return {
    loader,
    items: saved ? products.concat(saved.items) : products,
    next: saved ? saved.next : next,
  };
}

/** The mobile title bar's height (`.mobile-page-title`, `h-12`); the toolbar pins below it. */
const TITLE_BAR_PX = 48;

/**
 * On phones the toolbar pins under the sticky title bar once it scrolls up to
 * it (`is-stuck`), slides out of view while the page scrolls down and back in
 * when it scrolls up (`is-hidden`). In its own place on the page it never
 * hides. A zero-height sentinel above it tells when it is pinned, as in
 * `Header.tsx`. Styling: `04-components/product-list.scss`; desktop keeps the
 * plain toolbar.
 */
function MobileStickyToolbar({ children }: { children: ReactNode }) {
  const sentinelRef = useRef<HTMLDivElement>(null);
  // Inside the Salla app the title bar sits below the status bar.
  const safeTop = useAppSafeAreaTop();
  const direction = useScrollDirection();
  const [stuck, setStuck] = useState(false);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || typeof IntersectionObserver === 'undefined') return;
    const top = safeTop + TITLE_BAR_PX;
    const observer = new IntersectionObserver(
      // Out of view above the pin line, not below the fold.
      ([entry]) => setStuck(!entry.isIntersecting && entry.boundingClientRect.top < top),
      { threshold: 0, rootMargin: `-${top}px 0px 0px 0px` }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [safeTop]);

  const className = [
    's-catalog-toolbar-sticky',
    stuck && 'is-stuck',
    stuck && direction === 'down' && 'is-hidden',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <>
      <div ref={sentinelRef} aria-hidden="true" />
      <div className={className}>{children}</div>
    </>
  );
}

/** Filter show/hide (desktop toggle + mobile trigger) at the start, grid/list
 * switch + sort select at the end. */
function CatalogToolbar({
  showFilters,
  filtersHidden,
  onToggleFiltersHidden,
  onOpenMobileFilters,
  view,
  onViewChange,
  selectedSort,
  sortOptionsWithTrans,
  currentSortLabel,
  onSortChange,
}: {
  showFilters: boolean;
  filtersHidden: '0' | '1';
  onToggleFiltersHidden: () => void;
  onOpenMobileFilters: () => void;
  view: View;
  onViewChange: (view: View) => void;
  selectedSort: string;
  sortOptionsWithTrans: ReturnType<typeof sortOptions>;
  currentSortLabel: string | undefined;
  onSortChange: (event: React.ChangeEvent<HTMLSelectElement>) => void;
}) {
  const { t } = useTranslation();

  return (
    <div className="s-catalog-toolbar">
      {showFilters && (
        <div className="s-catalog-toolbar__group s-catalog-toolbar__filters">
          <button
            type="button"
            className="s-catalog-toolbar__filters-toggle hidden md:inline-flex"
            aria-pressed={filtersHidden === '1'}
            onClick={onToggleFiltersHidden}
          >
            <FilterHorizontalIcon aria-hidden="true" />
            {filtersHidden === '1'
              ? t('blocks.catalog.show_filters', 'Show filters')
              : t('blocks.catalog.hide_filters', 'Hide filters')}
          </button>

          <button
            type="button"
            onClick={onOpenMobileFilters}
            className="s-catalog-toolbar__filters-trigger md:hidden"
            aria-label={t('pages.categories.filters', 'Filters')}
          >
            <FilterHorizontalIcon aria-hidden="true" />
          </button>
        </div>
      )}

      <div className="s-catalog-toolbar__group s-catalog-toolbar__options">
        <div
          className="s-catalog-toolbar__views"
          role="group"
          aria-label={t('blocks.catalog.view', 'View')}
        >
          <button
            type="button"
            aria-pressed={view === 'grid'}
            aria-label={t('blocks.catalog.view_grid', 'Grid view')}
            onClick={() => onViewChange('grid')}
          >
            <DashboardSquare01Icon aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-pressed={view === 'list'}
            aria-label={t('blocks.catalog.view_list', 'List view')}
            onClick={() => onViewChange('list')}
          >
            <RightToLeftListBulletIcon aria-hidden="true" />
          </button>
        </div>

        {sortOptionsWithTrans.length > 0 && (
          <label className="s-catalog-toolbar__sort">
            <span className="s-catalog-toolbar__sort-label">
              {t('pages.categories.sorting', 'Sort By')}: <b>{currentSortLabel}</b>
            </span>
            <ChevronDownIcon aria-hidden="true" />
            <select value={selectedSort} onChange={onSortChange}>
              {sortOptionsWithTrans.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.name}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
    </div>
  );
}

/** The desktop filter column (when visible) + the product grid/list itself. */
function CatalogGrid({
  filtersVisible,
  filters,
  listKey,
  selectedSort,
  view,
  products,
  pagination,
  loader,
  listLayoutClass,
  wideGridClass,
  filterStatus,
  onRetry,
  isBrand,
}: {
  /** A `/brands/{id}` page: also renders the Twig `brands:single.items.*` hooks. */
  isBrand: boolean;
  filterStatus: 'idle' | 'loading' | 'ready' | 'error';
  onRetry: () => void;
  filtersVisible: boolean;
  filters: ProductListLoaderData['filters'];
  listKey: string;
  selectedSort: string;
  view: View;
  products: Product[];
  pagination: ProductListLoaderData['pagination'];
  loader: ItemsLoaderFn<Product>;
  listLayoutClass: string;
  wideGridClass: string;
}) {
  const { t } = useTranslation();
  const location = useLocation();

  return (
    <div className={filtersVisible ? 's-catalog-grid md:grid md:grid-cols-[288px_1fr] gap-8' : ''}>
      {filtersVisible && (
        <SallaFilters
          id="filters-menu"
          className="hidden md:block lg:sticky lg:top-20"
          filters={filters as never}
        />
      )}

      <div className="min-w-0">
        <HookSlot name="product:list.items.start" />
        {/* legacy name for the same point */}
        <HookSlot name="product:index.items.start" />
        {isBrand && <HookSlot name="brands:single.items.start" />}

        <div
          className={`flex min-h-screen${filterStatus === 'loading' ? ' opacity-60' : ''}`}
          aria-busy={filterStatus === 'loading'}
        >
          {filterStatus === 'error' ? (
            <div className="flex min-w-0 flex-1 flex-col items-center">
              <NoContent
                icon="sicon-shopping-bag"
                message={t('common.errors.error_occurred', 'Something went wrong')}
              />
              <button
                type="button"
                data-testid="store-catalog-filters-retry"
                className="link--primary mt-4"
                onClick={onRetry}
              >
                {t('common.elements.try_again', 'Try again')}
              </button>
            </div>
          ) : (
            <ItemsList<Product>
              key={`${listKey}-${selectedSort}-${view}`}
              resetKey={`${listKey}-${selectedSort}-${view}`}
              items={products}
              loader={loader}
              mode={pagination?.next ? 'infinite' : 'static'}
              pageUrl={location.pathname + location.searchStr}
              className="s-products-list flex-1 min-w-0"
              itemsClassName={`s-products-list-wrapper ${listLayoutClass}${filtersVisible ? ' s-products-list-with-filters' : ''}${wideGridClass}`}
              skeleton={<ProductCardSkeleton />}
              skeletonType="item"
              skeletonCount={12}
              empty={
                <NoContent
                  icon="sicon-shopping-bag"
                  message={t('pages.categories.no_products', 'No products found in this category')}
                />
              }
              t={(key, fallback) => t(key, fallback || key)}
            >
              {(items) =>
                items.map((prod, idx) => (
                  <ProductCard
                    key={prod.id}
                    product={prod}
                    index={idx}
                    // The first row is in view on load: its images are the largest paint.
                    imagePriority={idx < 2}
                    layout={view === 'list' ? 'horizontal' : 'vertical'}
                  />
                ))
              }
            </ItemsList>
          )}
        </div>

        {isBrand && <HookSlot name="brands:single.items.end" />}
        {/* legacy name for the same point */}
        <HookSlot name="product:index.items.end" />
        <HookSlot name="product:list.items.end" />
      </div>
    </div>
  );
}

/** The store-reviews block below the listing — categories only, and only when
 * the merchant has enabled it. */
function CategoryTestimonialsBlock({ enabled }: { enabled: boolean }) {
  if (!enabled) return null;

  return (
    // `estimatedHeight="0"`: `RenderWhenVisible` hard-codes `min-height` on
    // its wrapper and never clears it, so a store with no reviews would keep
    // an empty 400px gap. The block renders nothing until reviews arrive.
    <RenderWhenVisible estimatedHeight="0px" placeholder={<ReviewItemSkeleton />}>
      <CategoryTestimonials />
    </RenderWhenVisible>
  );
}

/**
 * Theme fork of the engine `ProductListPage`, registered as `product:list-page`
 * in `app/router.tsx` for every product listing.
 *
 * Same data flow as upstream; the toolbar is rebuilt as a pill with a product
 * count, a grid / list view switch and a styled sort control, plus a desktop
 * "hide filters" toggle that collapses the filter column. View + collapse state
 * persist in `localStorage`. Upgrade notes: `FORKS.md`.
 */

export function ProductListPage({
  page,
  source,
  query,
  products,
  pagination,
  filters,
}: ProductListLoaderData) {
  const { t } = useTranslation();
  const store = useStore();
  const { theme } = useTwilight();
  const navigate = useNavigate();
  const location = useLocation();

  const selectedSort = query.sort;
  const [filtersOpen, setFiltersOpen] = useState(false);
  // The merchant's card layout picks the view until the visitor switches it.
  // The visitor's choice is kept per layout, so changing the setting applies
  // again, also live in the theme editor.
  const cardLayout = useProductCardLayout();
  const [view, setView] = usePref<View>(
    `catalog-view-${cardLayout}`,
    ['grid', 'list'],
    cardLayout === 'horizontal' ? 'list' : 'grid'
  );
  const [filtersHidden, setFiltersHidden] = usePref<'0' | '1'>(
    'catalog-filters-hidden',
    ['0', '1'],
    '0'
  );

  const showFilters = !!(query.filters && store?.settings?.product?.filters);
  const filtersVisible = showFilters && filtersHidden === '0';

  // The selection made in `<salla-filters>` — re-queries the list (the route's
  // loader output was fetched without it).
  const {
    filters: appliedFilters,
    page: filteredPage,
    lastPage,
    status: filterStatus,
    retry: retryFilters,
  } = useAppliedFilters(source, selectedSort, showFilters);
  // While a new selection loads, the previous page stays up (dimmed, `aria-busy`); if the
  // request fails nothing stale passes for the new selection. Infinite scroll is only live
  // for the loader's own page or a fully loaded filtered one.
  const shownPage = filterStatus === 'ready' ? filteredPage : lastPage;
  const shownProducts =
    filterStatus === 'error'
      ? []
      : filterStatus === 'idle'
        ? products
        : (shownPage?.items ?? products);
  const shownNext =
    filterStatus === 'idle'
      ? pagination?.next
      : filterStatus === 'ready'
        ? filteredPage?.next
        : null;
  const filteredKey =
    filterStatus === 'idle'
      ? ''
      : `${filterStatus}${filterStatus === 'ready' ? JSON.stringify(appliedFilters) : ''}`;

  const isBrand = source.type === 'brands';
  const isReorder = source.type === 'reorder';
  useReorderButtons(isReorder);

  const sortOptionsWithTrans = useMemo(() => sortOptions(selectedSort, t), [selectedSort, t]);
  const currentSortLabel =
    sortOptionsWithTrans.find((o) => o.id === selectedSort)?.name ?? sortOptionsWithTrans[0]?.name;

  useEffect(() => {
    const handleFiltersChanged = () => setFiltersOpen(false);
    return onSallaEvent('salla-filters::changed', handleFiltersChanged);
  }, []);

  const handleSortChange = useCallback(
    (event: React.ChangeEvent<HTMLSelectElement>) => {
      // `location.pathname` (not `window.location.pathname`) — the router
      // already strips the store's username/locale base off it and re-adds
      // its own when navigating, so passing the raw browser path here
      // doubles it up (`/store/ar/store/ar/...`) and 404s.
      const params = new URLSearchParams(location.searchStr);
      params.set('sort', event.target.value);
      params.delete('page');
      const search = params.toString();
      navigate(location.pathname + (search ? `?${search}` : ''));
    },
    [navigate, location.pathname, location.searchStr]
  );

  const showBreadcrumbs = theme?.settings?.product_index_show_breadcrumbs !== false;
  // A sub-category's trail with its parents, as Twig shows it.
  const breadcrumbPage = useCategoryBreadcrumbPage(page, source, showBreadcrumbs);

  const listKey = source.value ?? source.type;
  // Merchant blocks go on category pages only, as in Twig; offers, search and brands get none.
  const blockScope = useMemo(
    () =>
      source.type === 'categories' && source.value ? { category_id: source.value } : undefined,
    [source.type, source.value]
  );
  const catalog = useCatalogLoader(
    source,
    selectedSort,
    shownProducts,
    shownNext,
    appliedFilters,
    view
  );

  const listLayoutClass =
    view === 'list' ? 's-products-list-horizontal-cards' : 's-products-list-vertical-cards';
  // Offers (and other filter-less lists) get the full row: 5 columns on desktop.
  const wideGridClass = !query.filters && view === 'grid' ? ' s-products-list-cols-5' : '';

  return (
    <div
      key={listKey}
      className="container px-2.5 mb-10"
      data-source={isReorder ? 'reorder' : undefined}
    >
      {showBreadcrumbs && <Breadcrumb page={breadcrumbPage} />}

      {/* Twig `brands/single.twig` hooks around the brand header, for apps that target them */}
      {isBrand && <HookSlot name="brands:single.details.start" context={{ brand: source.entity }} />}
      <BrandHeader source={source} />
      {isBrand && <HookSlot name="brands:single.details.end" context={{ brand: source.entity }} />}

      <HookSlot name="product:list.start" />

      {/* App-block hook `product.index.before_products_group_with_filter` — above the listing */}
      <BlockHookSlot
        name="product.index.before_products_group_with_filter"
        wrapper="s-before-products-list"
        className="!mt-0"
        scope={blockScope}
      />

      <h1 className="font-bold text-xl mb-4" id="page-main-title">
        {isBrand ? t('common.titles.products') : page.title}
      </h1>

      {/* Toolbar — one bar: filter show/hide at the start, options at the end */}
      <MobileStickyToolbar>
        <CatalogToolbar
          showFilters={showFilters}
          filtersHidden={filtersHidden}
          onToggleFiltersHidden={() => setFiltersHidden(filtersHidden === '1' ? '0' : '1')}
          onOpenMobileFilters={() => setFiltersOpen(true)}
          view={view}
          onViewChange={setView}
          selectedSort={selectedSort}
          sortOptionsWithTrans={sortOptionsWithTrans}
          currentSortLabel={currentSortLabel}
          onSortChange={handleSortChange}
        />
      </MobileStickyToolbar>

      <CatalogGrid
        filtersVisible={filtersVisible}
        filters={filters}
        listKey={`${listKey}${filteredKey}`}
        filterStatus={filterStatus}
        onRetry={retryFilters}
        isBrand={isBrand}
        selectedSort={selectedSort}
        view={view}
        products={catalog.items}
        pagination={{ next: catalog.next ?? null }}
        loader={catalog.loader}
        listLayoutClass={listLayoutClass}
        wideGridClass={wideGridClass}
      />

      {/* App-block hook `product.index.after_products_group_with_filter` — below the listing */}
      <BlockHookSlot
        name="product.index.after_products_group_with_filter"
        wrapper="s-after-products-list"
        scope={blockScope}
      />

      {showFilters && (
        <BottomSheet
          open={filtersOpen}
          onClose={() => setFiltersOpen(false)}
          title={t('pages.categories.filters', 'Filters')}
        >
          <SallaFilters id="filters-menu-mobile" filters={filters as never} />
        </BottomSheet>
      )}

      <CategoryTestimonialsBlock
        enabled={source.type === 'categories' && !!store?.settings?.category?.testimonial_enabled}
      />

      {/* App-block hook `product.index.after_testimonials` — after the store-reviews block */}
      <BlockHookSlot
        name="product.index.after_testimonials"
        wrapper="s-after-testimonials"
        scope={blockScope}
      />

      <HookSlot name="product:list.end" />
    </div>
  );
}
