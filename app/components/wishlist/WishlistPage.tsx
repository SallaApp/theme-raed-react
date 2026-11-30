import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ItemsList } from '@salla.sa/twilight-components-react';
import { SallaAddProductButton } from '@salla.sa/twilight-components-react/add-product-button';
import { SallaButton } from '@salla.sa/twilight-components-react/button';
import { wishlist } from '@salla.sa/twilight-theme-engine/api/wishlist';
import { SallaWishlistSimilarProducts, SallaWishlistSimilarToggle } from './SimilarProducts';
import type { Product } from '@salla.sa/twilight-theme-engine/types';
import { HookSlot, useWishlist, useMoney } from '@salla.sa/twilight-theme-engine/hooks';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';
import type { WishlistPageProps } from '@salla.sa/twilight-theme-engine/routes/account';
import { WishlistShareBar, useWishlistShare } from './WishlistShare';
import { NoContent, Image } from '@salla.sa/twilight-theme-engine/common';
import { useLocation } from '@salla.sa/twilight-theme-engine/providers';
import { onSallaEvent } from '@salla.sa/twilight-theme-engine/utils';

interface WishlistCardSelection {
  /** "Share specific items" mode: the card shows a checkbox and toggles on click. */
  selecting: boolean;
  selected: boolean;
  onToggle: (id: number) => void;
}

// The loaded component copies host attributes (not properties) onto its inner salla-button.
const setAddButtonAttributes = (el: HTMLElement | null) => {
  el?.setAttribute('loader-position', 'center');
  el?.setAttribute('fill', 'outline');
};

const REMOVING_MS = 300;

const REMOVING_STYLE: CSSProperties = {
  opacity: 0,
  transform: 'scale(0.95)',
  transition: `opacity ${REMOVING_MS}ms ease-in-out, transform ${REMOVING_MS}ms ease-in-out`,
};

function WishlistCard({
  product: prod,
  selection,
  removing,
  onRemoved,
}: {
  product: Product;
  selection?: WishlistCardSelection;
  /** Fades the card out, then calls `onRemoved` once the fade ends. */
  removing?: boolean;
  onRemoved?: (id: number) => void;
}) {
  const { remove } = useWishlist();
  const { format } = useMoney();

  // Drops the card even when `transitionend` never fires (hidden tab, overridden styles).
  useEffect(() => {
    if (!removing) return;
    const timer = setTimeout(() => onRemoved?.(Number(prod.id)), REMOVING_MS + 50);
    return () => clearTimeout(timer);
  }, [removing, onRemoved, prod.id]);

  const handleRemove = () => {
    if (prod.id) {
      remove(Number(prod.id));
    }
  };

  const displayPrice = prod.sale_price ?? prod.price;
  const regularPrice = prod.regular_price;

  return (
    <>
    <div
      id={`wishlist-product-${prod.id}`}
      className={`product-entry product-entry--wishlist${selection?.selected ? ' is-selected' : ''}`}
      style={removing ? REMOVING_STYLE : undefined}
      onTransitionEnd={(event) => {
        if (removing && event.target === event.currentTarget && event.propertyName === 'opacity') {
          onRemoved?.(Number(prod.id));
        }
      }}
    >
      {selection?.selecting && (
        <input
          type="checkbox"
          className="s-wishlist-select shrink-0 rtl:ml-4 ltr:mr-4"
          aria-label={prod.name}
          checked={selection.selected}
          onChange={() => selection.onToggle(Number(prod.id))}
        />
      )}
      <div className="flex items-center mb-4 sm:mb-0">
        <a href={prod.url} className="product-entry__image">
          <Image
            className="object-cover w-full h-full"
            src={prod.image?.url}
            alt={prod.image?.alt ?? prod.name}
            aspectRatio="1/1"
          />
        </a>
        <div className="flex-1 rtl:pr-5 ltr:pl-5">
          <h3 className="text-sm text-gray-800 leading-6 mb-1.5 rtl:pl-5 ltr:pr-5 rtl:md:pl-8 ltr:md:pr-8 line-clamp-1">
            <a href={prod.url}>{prod.name}</a>
          </h3>
          <div className="w-full center-between">
            {prod.is_on_sale && regularPrice ? (
              <div className="space-x-1 rtl:space-x-reverse">
                <h4 className="inline-block text-sm font-bold text-red-400">
                  {format(displayPrice)}
                </h4>
                <span className="text-sm text-gray-500 line-through">{format(regularPrice)}</span>
              </div>
            ) : (
              <h4 className="text-sm font-bold">{format(displayPrice)}</h4>
            )}
          </div>
        </div>
      </div>
      <div className="flex items-center space-x-4 rtl:space-x-reverse">
        <SallaWishlistSimilarToggle product-id={String(prod.id)} product-name={prod.name} />
        <SallaAddProductButton
          ref={setAddButtonAttributes}
          productStatus={prod.status}
          productId={prod.id}
          productType={prod.type}
          fill="outline"
          className="flex-grow w-full sm:grow-0 md:w-40"
        />
        <SallaButton
          loaderPosition="center"
          shape="icon"
          size="small"
          color="danger"
          className="btn--delete"
          onClick={handleRemove}
        >
          <i className="sicon-cancel" />
        </SallaButton>
      </div>
    </div>
    <SallaWishlistSimilarProducts product-id={String(prod.id)} />
    </>
  );
}

/** The loaded wishlist pages, reloaded from the server once every loaded card is removed (like Twig). */
function useWishlistItems(
  { query, products, pagination }: WishlistPageProps,
  onRemoved: (id: number) => void
) {
  const queryClient = useQueryClient();
  // Track the next page to load (starts at page 2 since page 1 is SSR)
  const nextPageRef = useRef(query.page + 1);
  const [removedIds, setRemovedIds] = useState<ReadonlySet<number>>(() => new Set());
  const [removingIds, setRemovingIds] = useState<ReadonlySet<number>>(() => new Set());
  const [reloaded, setReloaded] = useState<{
    items: Product[];
    next: string | null;
    generation: number;
  } | null>(null);
  const loadedRef = useRef({
    ids: products.map((prod) => Number(prod.id)),
    hasMore: !!pagination?.next,
  });

  // A `?page=` navigation keeps this instance, so drop what the previous page removed or reloaded.
  const [loadedProducts, setLoadedProducts] = useState(products);
  if (loadedProducts !== products) {
    setLoadedProducts(products);
    setRemovedIds(new Set());
    setRemovingIds(new Set());
    setReloaded(null);
  }

  useEffect(() => {
    nextPageRef.current = query.page + 1;
    loadedRef.current = {
      ids: products.map((prod) => Number(prod.id)),
      hasMore: !!pagination?.next,
    };
  }, [products, query.page, pagination?.next]);

  useEffect(() => {
    const handleRemoved = (_response: unknown, id: unknown) => {
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      (reduceMotion ? setRemovedIds : setRemovingIds)((current) =>
        new Set(current).add(Number(id))
      );
      onRemoved(Number(id));
    };

    return onSallaEvent('wishlist::removed', handleRemoved);
  }, [onRemoved]);

  useEffect(() => {
    const { ids, hasMore } = loadedRef.current;
    if (!ids.length || !ids.every((id) => removedIds.has(id))) return;

    const reset = (items: Product[], next: string | null) => {
      nextPageRef.current = query.page + 1;
      loadedRef.current = { ids: items.map((prod) => Number(prod.id)), hasMore: !!next };
      setRemovedIds(new Set());
      setRemovingIds(new Set());
      setReloaded((current) => ({ items, next, generation: (current?.generation ?? 0) + 1 }));
    };

    if (!hasMore) {
      reset([], null);
      return;
    }

    let cancelled = false;
    queryClient
      .fetchQuery({ ...wishlist.queries.list({ page: query.page }), staleTime: 0 })
      .then((result) => {
        if (!cancelled) reset(result.items, result.next);
      })
      // A failed reload keeps the list as it is; later pages still load on scroll.
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [removedIds, query.page, products, queryClient]);

  const loader = async () => {
    const pageToLoad = nextPageRef.current;
    const result = await wishlist.list({ page: pageToLoad });

    nextPageRef.current = pageToLoad + 1;
    loadedRef.current = {
      ids: [...loadedRef.current.ids, ...result.items.map((prod) => Number(prod.id))],
      hasMore: !!result.next,
    };

    return {
      items: result.items,
      next: result.next,
    };
  };

  const finishRemoving = useCallback((id: number) => {
    setRemovedIds((current) => (current.has(id) ? current : new Set(current).add(id)));
  }, []);

  return {
    items: reloaded ? reloaded.items : products,
    next: reloaded ? reloaded.next : pagination?.next,
    generation: reloaded?.generation ?? 0,
    removedIds,
    removingIds,
    finishRemoving,
    loader,
  };
}

export function WishlistPage(props: WishlistPageProps) {
  const { t } = useTranslation();
  const { pathname, searchStr } = useLocation();
  const shareState = useWishlistShare();
  const selectedIdSet = useMemo(() => new Set(shareState.selectedIds), [shareState.selectedIds]);
  const { items, next, generation, removedIds, removingIds, finishRemoving, loader } =
    useWishlistItems(props, shareState.deselect);
  const hasRemaining = items.some((prod) => !removedIds.has(Number(prod.id)));

  return (
    <div className="space-y-5" id="wishlist">
      {/* The SDK unconditionally auto-renders its own `<salla-wishlist-actions>` into this
          slot on every `customer.wishlist` page (tools/twilight's init-static-sections.js),
          but that widget only works alongside a sibling `<salla-products-list>` web
          component -- this page renders its products via the React-native `ItemsList`
          instead, so the SDK's widget never finds one and sits permanently disabled.
          `WishlistShareBar` below is this page's own, fully working replacement for the
          exact same "Share" feature. The slot itself stays (removing it would also drop
          whatever themes/apps register here via the hook registry, not just this widget);
          `#wishlist > salla-wishlist-actions` (user-pages.scss) hides just the dead
          SDK widget, which the SDK always inserts as this element's first child. */}
      <HookSlot name="customer:wishlist.items.start" />
      <WishlistShareBar state={shareState} hasProducts={hasRemaining || !!next} />
      <ItemsList<Product>
        key={generation}
        items={items}
        loader={loader}
        mode={next ? 'infinite' : 'static'}
        pageUrl={pathname + searchStr}
        className="s-products-list"
        itemsClassName="s-products-list-wrapper s-products-list-row-cards"
        empty={
          <div className="text-center py-16">
            <NoContent
              icon="sicon-heart"
              message={t('common.errors.no_wishlist', "You don't have any wishes")}
              actionLabel={t('pages.offer.continue_shopping', 'Continue shopping')}
              actionUrl="/"
            />
          </div>
        }
        t={(key, fallback) => t(key, fallback || key)}
      >
        {(items) => {
          const remaining = items.filter((item) => !removedIds.has(Number(item.id)));
          shareState.loadedIdsRef.current = remaining.map((item) => Number(item.id));
          return remaining.map((prod) => (
            <WishlistCard
              key={prod.id}
              product={prod}
              removing={removingIds.has(Number(prod.id))}
              onRemoved={finishRemoving}
              selection={{
                selecting: shareState.selecting,
                selected: selectedIdSet.has(Number(prod.id)),
                onToggle: shareState.toggleSelected,
              }}
            />
          ));
        }}
      </ItemsList>
      <HookSlot name="customer:wishlist.items.end" />
    </div>
  );
}
