import { useEffect, useState, type RefObject } from 'react';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';
import { getActiveCurrency } from '@salla.sa/twilight-theme-engine/api/client';
import type { Product } from '@salla.sa/twilight-theme-engine/types';
import { PriceAmount } from '../PriceAmount';
import { trackPdp } from '../../../lib/trackPdp';

/** The page's product form and its add-to-cart button, as `AddToCartForm` draws them. */
const FORM_SELECTOR = 'form.product-form';
const BUTTON_SELECTOR = 'salla-add-product-button';

type ProductOptionsElement = HTMLElement & { validateAndScroll?: () => Promise<boolean> };

/**
 * Whether the page's main add-to-cart button has scrolled up out of view. Not before
 * the visitor reaches it, and not while it shows: the bar stands in for it only once
 * it is gone above the viewport.
 */
export function useMainButtonScrolledAway(
  pageRef: RefObject<HTMLElement | null>,
  enabled: boolean
): boolean {
  const [away, setAway] = useState(false);

  useEffect(() => {
    if (!enabled || typeof IntersectionObserver === 'undefined') return;
    const button = pageRef.current?.querySelector(`${FORM_SELECTOR} ${BUTTON_SELECTOR}`);
    if (!button) return;
    const observer = new IntersectionObserver(([entry]) => {
      setAway(!entry.isIntersecting && entry.boundingClientRect.top < 0);
    });
    observer.observe(button);
    return () => observer.disconnect();
  }, [pageRef, enabled]);

  return enabled && away;
}

/**
 * Adds the product through the page's own form, so the options, quantity and
 * attachments the visitor picked go with it. A required option left empty stops it:
 * the options element scrolls to the field and shows its error.
 */
export async function submitProductForm(page: ParentNode | null): Promise<boolean> {
  const form = page?.querySelector<HTMLFormElement>(FORM_SELECTOR);
  if (!form) return false;
  const options = form.querySelector<ProductOptionsElement>('salla-product-options');
  if (options?.validateAndScroll && !(await options.validateAndScroll())) return false;
  form.requestSubmit();
  return true;
}

/**
 * Desktop only: a bar pinned to the bottom of the screen once the main add-to-cart
 * button scrolls away. Phones keep the form's own sticky bar (`sticky-product-bar`).
 */
export function DesktopStickyBar({
  product,
  enabled,
  pageRef,
}: {
  product: Product;
  enabled: boolean;
  /** The page the bar stands in for: it holds the product form and its button. */
  pageRef: RefObject<HTMLElement | null>;
}) {
  const { t } = useTranslation();
  const shown = useMainButtonScrolledAway(pageRef, enabled && !product.is_out_of_stock);
  const currency = getActiveCurrency(product.currency);

  if (!enabled) return null;

  return (
    <div
      className={`pdp-desktop-sticky hidden md:block${shown ? ' is-visible' : ''}`}
      aria-hidden={!shown}
      data-testid="pdp-desktop-sticky"
    >
      <div className="container flex items-center gap-4 py-3">
        {product.image?.url ? (
          <img
            src={product.image.url}
            alt={product.image.alt || product.name}
            width={48}
            height={48}
            className="h-12 w-12 shrink-0 rounded-md object-cover"
          />
        ) : null}
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold">{product.name}</p>
          <p className="flex items-center gap-2 text-sm">
            <span className="font-bold">
              <PriceAmount
                amount={product.is_on_sale ? product.sale_price : product.price}
                currency={currency}
              />
            </span>
            {product.is_on_sale ? (
              <span className="text-gray-500 line-through">
                <PriceAmount amount={product.regular_price} currency={currency} />
              </span>
            ) : null}
          </p>
        </div>
        <button
          type="button"
          className="btn btn--primary pdp-desktop-sticky__add"
          tabIndex={shown ? 0 : -1}
          onClick={() => {
            trackPdp('sticky_atc_tapped', {
              product_id: product.id,
              device: 'desktop',
              price: product.is_on_sale ? product.sale_price : product.price,
              currency,
            });
            void submitProductForm(pageRef.current);
          }}
        >
          {product.add_to_cart_label || t('pages.cart.add_to_cart')}
        </button>
      </div>
    </div>
  );
}
