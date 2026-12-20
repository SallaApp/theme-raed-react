import { useEffect, useState, type RefObject } from 'react';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';
import { getActiveCurrency } from '@salla.sa/twilight-theme-engine/api/client';
import type { Product } from '@salla.sa/twilight-theme-engine/types';
import { PriceAmount } from '../PriceAmount';
import { trackPdp } from '../../../lib/trackPdp';

/** The page's product form and its add-to-cart button, as `AddToCartForm` draws them. */
const FORM_SELECTOR = 'form.product-form';
const BUTTON_SELECTOR = 'salla-add-product-button';

/** Apple's element, registered by the SDK script that draws the page's own button. */
declare module 'react' {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace JSX {
    interface IntrinsicElements {
      'apple-pay-button': DetailedHTMLProps<HTMLAttributes<HTMLElement>, HTMLElement> & {
        buttonstyle?: string;
        type?: string;
        class?: string;
      };
    }
  }
}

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
    const page = pageRef.current;
    if (!page) return;
    // The bottom margin counts a button still below the screen as in view, so a jump
    // from below it to past it is a change too, and reported.
    const observer = new IntersectionObserver(
      (entries) => {
        const { isIntersecting, boundingClientRect } = entries[entries.length - 1];
        setAway(!isIntersecting && boundingClientRect.top < 0);
      },
      { rootMargin: '0px 0px 100000% 0px' }
    );
    // The button isn't in the server HTML and can be drawn again later (another
    // variant, a section moved in the editor), so follow the one the page has now.
    let button: Element | null = null;
    const watch = () => {
      const next = page.querySelector(`${FORM_SELECTOR} ${BUTTON_SELECTOR}`);
      if (next === button) return;
      button = next;
      observer.disconnect();
      if (button) observer.observe(button);
      else setAway(false);
    };
    watch();
    const mutations = new MutationObserver(watch);
    mutations.observe(page, { childList: true, subtree: true });
    return () => {
      mutations.disconnect();
      observer.disconnect();
    };
  }, [pageRef, enabled]);

  return enabled && away;
}

/** The page's own express buttons: the SDK draws them inside `salla-add-product-button`. */
const BUY_NOW_SELECTOR = `${FORM_SELECTOR} .s-add-product-button-buy-now button`;
const APPLE_PAY_SELECTOR = `${FORM_SELECTOR} apple-pay-button`;

/** A button's wording without its icon, whose SVG `<title>` would read as text. */
function labelOf(button: Element | null): string {
  if (!button) return '';
  const copy = button.cloneNode(true) as Element;
  copy.querySelectorAll('svg').forEach((icon) => icon.remove());
  return copy.textContent?.trim() ?? '';
}

const QUANTITY_SELECTOR = `${FORM_SELECTOR} salla-quantity-input`;

/** The form's quantity, when it has a stepper: the bar shows it and presses its buttons. */
function useFormQuantity(pageRef: RefObject<HTMLElement | null>, enabled: boolean) {
  const [quantity, setQuantity] = useState<string | null>(null);

  useEffect(() => {
    const page = pageRef.current;
    if (!enabled || !page) return;
    const read = () =>
      setQuantity(page.querySelector<HTMLInputElement>(`${QUANTITY_SELECTOR} input`)?.value ?? null);
    read();
    const mutations = new MutationObserver(read);
    mutations.observe(page, { childList: true, subtree: true });
    // The stepper reports a new value with these; neither shows up as a mutation.
    page.addEventListener('change', read);
    page.addEventListener('input', read);
    return () => {
      mutations.disconnect();
      page.removeEventListener('change', read);
      page.removeEventListener('input', read);
    };
  }, [pageRef, enabled]);

  return quantity;
}

/**
 * Which express buttons the page offers. The bar mirrors them and presses the
 * originals, so checkout, validation and tracking stay the widgets' own.
 */
function useExpressButtons(pageRef: RefObject<HTMLElement | null>, enabled: boolean) {
  const [buttons, setButtons] = useState({ buyNow: '', applePay: false });

  useEffect(() => {
    const page = pageRef.current;
    if (!enabled || !page) return;
    const read = () => {
      const buyNow = labelOf(page.querySelector(BUY_NOW_SELECTOR));
      const applePay = Boolean(page.querySelector(APPLE_PAY_SELECTOR));
      setButtons((now) =>
        now.buyNow === buyNow && now.applePay === applePay ? now : { buyNow, applePay }
      );
    };
    read();
    const mutations = new MutationObserver(read);
    mutations.observe(page, { childList: true, subtree: true });
    return () => mutations.disconnect();
  }, [pageRef, enabled]);

  return buttons;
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
  if (options?.validateAndScroll && !(await options.validateAndScroll())) {
    trackPdp('add_to_cart_blocked', {
      product_id: Number(new FormData(form).get('id')),
      reason: 'required_option',
    });
    return false;
  }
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
  const express = useExpressButtons(pageRef, enabled);
  const quantity = useFormQuantity(pageRef, enabled);
  const press = (selector: string) =>
    pageRef.current?.querySelector<HTMLElement>(selector)?.click();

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
        {quantity !== null && !product.is_out_of_stock ? (
          // The SDK stepper's own classes, so it looks like the one in the form.
          <div className="s-quantity-input shrink-0" data-testid="pdp-sticky-quantity">
            <div className="s-quantity-input-container">
              <button
                type="button"
                className="s-quantity-input-increase-button s-quantity-input-button"
                tabIndex={shown ? 0 : -1}
                aria-label={t('pages.products.increase_quantity')}
                onClick={() => press(`${QUANTITY_SELECTOR} .s-quantity-input-increase-button`)}
              >
                <i className="sicon-add" aria-hidden="true" />
              </button>
              <output className="s-quantity-input-input">{quantity}</output>
              <button
                type="button"
                className="s-quantity-input-decrease-button s-quantity-input-button"
                tabIndex={shown ? 0 : -1}
                aria-label={t('pages.products.decrease_quantity')}
                onClick={() => press(`${QUANTITY_SELECTOR} .s-quantity-input-decrease-button`)}
              >
                <i className="sicon-minus" aria-hidden="true" />
              </button>
            </div>
          </div>
        ) : null}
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
        {express.buyNow && !product.is_out_of_stock ? (
          <button
            type="button"
            className="btn btn--outline-primary pdp-desktop-sticky__buy-now"
            tabIndex={shown ? 0 : -1}
            onClick={() => press(BUY_NOW_SELECTOR)}
          >
            <span>{express.buyNow}</span>
            <i className="sicon-full-wallet" aria-hidden="true" />
          </button>
        ) : null}
        {express.applePay && !product.is_out_of_stock ? (
          <apple-pay-button
            class="pdp-desktop-sticky__apple-pay"
            buttonstyle="black"
            type="buy"
            tabIndex={shown ? 0 : -1}
            onClick={() => press(APPLE_PAY_SELECTOR)}
          />
        ) : null}
      </div>
    </div>
  );
}
