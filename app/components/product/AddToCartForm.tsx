import { SallaAddProductButton } from '@salla.sa/twilight-components-react/add-product-button';
import { SallaButton } from '@salla.sa/twilight-components-react/button';
import { SallaCountDown } from '@salla.sa/twilight-components-react/count-down';
import { SallaFileUpload } from '@salla.sa/twilight-components-react/file-upload';
import { SallaGifting } from '@salla.sa/twilight-components-react/gifting';
import { SallaMultipleBundleProduct } from '@salla.sa/twilight-components-react/multiple-bundle-product';
import { SallaProductSizeGuide } from '@salla.sa/twilight-components-react/product-size-guide';
import { SallaQuantityInput } from '@salla.sa/twilight-components-react/quantity-input';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';
import { hapticImpact } from '@salla.sa/twilight-theme-engine/native-app';
import { useTwilight } from '@salla.sa/twilight-theme-engine/providers';
import { getActiveCurrency } from '@salla.sa/twilight-theme-engine/api/client';
import type { Product } from '@salla.sa/twilight-theme-engine/types';
import type { ReactNode } from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useHydrated } from '../../hooks/useHydrated';
import { usePriceBump } from '../../hooks/usePriceBump';
import { ProductOptionsPanel, type PanelOption } from '../common/ProductOptionsPanel';
import { PriceAmount } from './PriceAmount';
import { trackProductEvent } from '@salla.sa/twilight-theme-engine/product';

/** The web component's `type="submit"` path skips its own loader, so drive the
    inner `<salla-button>` spinner by hand. */
type LoadableButton = HTMLElement & { load?: () => void; stop?: () => void };
const addButton = (form: HTMLFormElement | null): LoadableButton | null =>
  // Scoped to the add button: options render their own `salla-button`s (the map's
  // "pick location") earlier in the form, and the spinner would land on those.
  (form?.querySelector('salla-add-product-button salla-button') as LoadableButton | null) ?? null;

type ProductOptionsElement = HTMLElement & { validateAndScroll?: () => Promise<boolean> };

interface AddToCartFormProps {
  product: Product;
  stickyAddToCart?: boolean;
  giftingIntro?: string;
  formStartSlot?: ReactNode;
  formEndSlot?: ReactNode;
}

/** True when the click came from the buy-now widget (`<salla-mini-checkout-widget>`,
 *  a shadow-DOM element — hence `composedPath`, not `closest`). */
const isQuickBuyClick = (e: { nativeEvent: Event }) =>
  e.nativeEvent
    .composedPath()
    .some((node) => (node as HTMLElement).localName === 'salla-mini-checkout-widget');

// Forms whose buy-now widget was just clicked. The widget lives inside the product form and
// its click must never add the product to the cart, so the one submit that click can cause
// (it runs in the same task, right after the click) is dropped. The flag is cleared as soon
// as it has done that, or when the task ends — a later, deliberate add-to-cart press is
// never swallowed.
const quickBuyPending = new WeakSet<HTMLFormElement>();

const handleQuickBuyClick = (e: React.MouseEvent<HTMLFormElement>) => {
  if (!isQuickBuyClick(e)) return;
  const form = e.currentTarget;
  quickBuyPending.add(form);
  window.setTimeout(() => quickBuyPending.delete(form), 0);
};

// Forms whose add-to-cart was just pressed: a field that fails validation in the same
// task is what stopped it. (Typing in a field also validates, and must not count.)
const addPending = new WeakSet<HTMLFormElement>();

const handleAddClick = (e: React.MouseEvent<HTMLFormElement>) => {
  if (isQuickBuyClick(e) || !(e.target as Element).closest?.('salla-add-product-button')) return;
  const form = e.currentTarget;
  addPending.add(form);
  window.setTimeout(() => addPending.delete(form), 0);
};

const handleInvalid = (e: React.FormEvent<HTMLFormElement>) => {
  const form = e.currentTarget;
  // Once per press, however many fields are empty.
  if (!addPending.delete(form)) return;
  const name = (e.target as HTMLInputElement).name ?? '';
  trackProductEvent('add_to_cart_blocked', {
    product_id: Number(new FormData(form).get('id')),
    reason: name.startsWith('options[') ? 'required_option' : 'required_field',
  });
};

const trackOption = (e: React.FormEvent<HTMLFormElement>) => {
  const field = e.target as HTMLInputElement;
  const option = /^options\[(\d+)\]/.exec(field.name ?? '');
  if (!option) return;
  trackProductEvent('option_selected', {
    product_id: Number(new FormData(e.currentTarget).get('id')),
    option_id: option[1],
    value: field.value,
  });
};

const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
  e.preventDefault();
  if (quickBuyPending.delete(e.currentTarget)) return;
  hapticImpact('medium');
  const btn = addButton(e.currentTarget);
  btn?.load?.();
  // Safety net: the cart events clear it on a real response; this covers a
  // silent validation bail (`salla.form.onSubmit` returns `false` either way).
  window.setTimeout(() => btn?.stop?.(), 8000);
  window.salla?.form.onSubmit('cart.addItem', e);
};

// `redesign`: the sections layout. The classic form reports and draws nothing new.
const handleChange = (e: React.FormEvent<HTMLFormElement>, redesign: boolean) => {
  if (redesign) trackOption(e);
  const form = e.currentTarget;
  // Not reportValidity(): it focuses and scrolls to the first empty required option mid-edit.
  const isComplete = Array.from(form.elements).every(
    (el) => !(el as HTMLInputElement).willValidate || (el as HTMLInputElement).validity.valid
  );
  if (isComplete) {
    window.salla?.product?.getPrice(new FormData(form));
    return;
  }
  // A new quantity can't be priced yet: show the empty options, like the add-to-cart button.
  if ((e.target as Element).closest?.('salla-quantity-input')) {
    void form.querySelector<ProductOptionsElement>('salla-product-options')?.validateAndScroll?.();
  }
};

/** Weight line + a link that opens the size-guide modal. Renders nothing for a
 * product with neither. */
function WeightAndSizeGuideSection({ product }: { product: Product }) {
  const { t } = useTranslation();
  if (!product.weight && !product.has_size_guide) return null;

  return (
    <section>
      {product.weight && (
        <div
          className={`center-between ${product.has_size_guide ? 'pb-5 mb-5 border-b-[1px]' : ''}`}
        >
          <b className="form-label rtl:space-x-reverse space-x-1">
            <i className="sicon-luggage-cart"></i>
            <span>{t('pages.products.weight')}</span>
          </b>
          <span className="product-weight text-sm">{product.weight}</span>
        </div>
      )}
      {product.has_size_guide && (
        <>
          <div className="center-between">
            <b className="form-label rtl:space-x-reverse space-x-1">
              <i className="sicon-pencil-ruler"></i>
              <span>{t('pages.products.size_guides')}</span>
            </b>
            <SallaButton
              shape="link"
              color="primary"
              className="!p-0 text-sm with-arrow"
              onClick={() => window.salla?.event?.dispatch('size-guide::open', String(product.id))}
            >
              {t('pages.products.show_size_guides')}
              <i className="sicon-keyboard_arrow_left"></i>
            </SallaButton>
          </div>
          <SallaProductSizeGuide />
        </>
      )}
    </section>
  );
}

/** The note / file-upload tabs and their collapse panels. Renders nothing for a
 * product with neither. A closed panel is only collapsed visually, so it is
 * also `inert`: Tab skips its field until the tab opens it. */
function AttachmentsSection({
  product,
  activeCollapse,
  onToggle,
}: {
  product: Product;
  activeCollapse: string | null;
  onToggle: (id: string) => void;
}) {
  const { t } = useTranslation();
  if (!product.can_add_note && !product.can_upload_file) return null;

  const noteId = `note_${product.id}`;
  const fileId = `file_${product.id}`;

  return (
    <section>
      <div className="sm:grid sm:grid-cols-3 sm:gap-4 sm:items-start">
        <div className="form-label">
          <b className="block">{t('pages.products.attachments')}</b>
        </div>
        <div className="mt-1 sm:mt-0 sm:col-span-2 text-end">
          <div className="flex rtl:space-x-reverse space-x-3">
            {product.can_add_note && (
              <button
                type="button"
                onClick={() => onToggle(noteId)}
                aria-expanded={activeCollapse === noteId}
                aria-controls={`${noteId}_panel`}
                className={`btn-tab btn--collapse ${activeCollapse === noteId ? 'is-opened' : 'is-closed'}`}
              >
                <i className="font-medium sicon-chat-conversation-alt rtl:ml-1.5 ltr:mr-1.5"></i>
                <span className="fix-align">{t('pages.products.add_note')}</span>
              </button>
            )}
            {product.can_upload_file && (
              <button
                type="button"
                onClick={() => onToggle(fileId)}
                aria-expanded={activeCollapse === fileId}
                aria-controls={`${fileId}_panel`}
                className={`btn-tab btn--collapse ${activeCollapse === fileId ? 'is-opened' : 'is-closed'}`}
              >
                <i className="font-medium sicon-paperclip rtl:ml-1.5 ltr:mr-1.5"></i>
                <span className="fix-align">{t('pages.products.add_file')}</span>
              </button>
            )}
          </div>

          {product.can_add_note && (
            <div
              id={`${noteId}_panel`}
              inert={activeCollapse !== noteId}
              className={`collapse-content ${activeCollapse === noteId ? 'is-opened' : 'is-closed'}`}
            >
              <div className="pt-4">
                <textarea
                  className="animated animatedfadeInDown fadeInDown form-input h-16 bg-gray-50 block"
                  placeholder={t('pages.products.notes_placeholder')}
                  name="notes"
                  cols={30}
                  rows={10}
                  defaultValue={product.notes}
                ></textarea>
              </div>
            </div>
          )}

          {product.can_upload_file && (
            <div
              id={`${fileId}_panel`}
              inert={activeCollapse !== fileId}
              className={`collapse-content ${activeCollapse === fileId ? 'is-opened' : 'is-closed'}`}
            >
              <div className="pt-4 px-1">
                <SallaFileUpload
                  accept="image/png, image/jpeg, image/jpg, image/gif, video/*, application/pdf"
                  className="product-option-uploader"
                >
                  <div className="product-option-uploader-placholder">
                    <span className="product-option-uploader-placholder-icon">
                      <i className="sicon-camera"></i>
                    </span>
                    <p className="profile-filepond-placholder-text">
                      {t('common.uploader.drag_and_drop')}
                    </p>
                    <span className="filepond--label-action">{t('common.uploader.browse')}</span>
                  </div>
                </SallaFileUpload>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

/** Sale / starting-or-normal price, plus the out-of-stock message — the
 * left-hand side of the sticky bar's quantity row. */
function StickyPriceDisplay({ product, priceBump }: { product: Product; priceBump: number }) {
  const { t } = useTranslation();
  // The API converts the amounts but still labels them in the store's own currency.
  const priceCurrency = getActiveCurrency(product.currency);
  const priceBumpClass = priceBump ? ' price-bump' : '';

  return (
    <>
      <div
        className={`price-wrapper flex items-center gap-4 whitespace-nowrap ${product.is_out_of_stock ? 'hidden' : ''}`}
      >
        <div
          key={`sale-${priceBump}`}
          className={`price_is_on_sale${priceBumpClass} space-x-2 rtl:space-x-reverse whitespace-nowrap ${product.is_on_sale ? '' : 'hidden'}`}
        >
          <span className="price-bump__now total-price text-red-800 font-bold text-xl inline-block">
            <PriceAmount amount={product.sale_price} currency={priceCurrency} />
          </span>
          <span className="before-price text-gray-500 line-through">
            <PriceAmount amount={product.regular_price} currency={priceCurrency} />
          </span>
        </div>
        <div
          key={`plain-${priceBump}`}
          className={`starting-or-normal-price${priceBumpClass} gap-4 ${product.is_on_sale ? 'hidden' : 'flex'}`}
        >
          {product.starting_price ? (
            <span className="starting-price-title">{t('pages.products.starting_price')}</span>
          ) : null}
          <span className="price-bump__now total-price font-bold text-xl inline-block">
            <PriceAmount amount={product.starting_price ?? product.price} currency={priceCurrency} />
          </span>
        </div>
      </div>

      <div
        className={`out-of-stock min-h-7 leading-7 text-base text-red-600 dark:text-red-400 !opacity-50 font-bold ${product.is_out_of_stock ? 'scale-pulse' : 'hidden'}`}
      >
        {t('pages.products.out_of_stock')}
      </div>
    </>
  );
}

/** A booking / hidden-quantity product always orders exactly one — post a
 * hidden `1` instead of the stepper. */
function StickyQuantityField({ product }: { product: Product }) {
  const { t } = useTranslation();
  const max = product.max_quantity;
  // The loaded salla-quantity-input reads `name`/`max` from attributes; the wrapper sets properties.
  const quantityRef = useCallback(
    (el: HTMLElement | null) => {
      if (!el) return;
      el.setAttribute('name', 'quantity');
      if (max) el.setAttribute('max', String(max));
      else el.removeAttribute('max');
    },
    [max]
  );

  if (product.is_hidden_quantity || product.type === 'booking') {
    return (
      <input type="hidden" value="1" name="quantity" aria-label={t('pages.products.quantity')} />
    );
  }

  return (
    <SallaQuantityInput
      ref={quantityRef}
      max={product.max_quantity ?? undefined}
      value={1}
      name="quantity"
      aria-label={t('pages.products.quantity')}
      className="border-gray-200 flex ms-auto"
    />
  );
}

/** Live price + quantity stepper + the add-to-cart button itself. */
function StickyProductBar({
  product,
  stickyAddToCart,
  priceBump,
  hasPreorder,
  redesign = false,
}: {
  product: Product;
  stickyAddToCart?: boolean;
  priceBump: number;
  hasPreorder: boolean;
  /** The sections layout: it tracks the phone bar's taps and labels the quantity row. */
  redesign?: boolean;
}) {
  const { store } = useTwilight();
  // The storefront API doesn't send `can_quick_buy` for a product, so gating on it
  // alone never shows the buy-now (+ Apple Pay) widget. Fall back to the store's
  // quick-purchase setting; the button itself still checks status, product type
  // and the wallet's availability before it renders anything.
  const quickBuy = product.can_quick_buy ?? !!store?.settings?.buy_now;
  // The loaded component copies host attributes (not properties) onto its inner salla-button.
  const addButtonRef = useCallback((el: HTMLElement | null) => {
    el?.setAttribute('width', 'wide');
    el?.setAttribute('type', 'submit');
  }, []);
  // Sold out with nothing to sign up for: on phones the sticky bar shows only the
  // out-of-stock label (`product.scss`). "Notify me" (`out-and-notify`) keeps its button.
  // The storefront API sends the raw `status: 'out'` even when "notify me" is enabled; the
  // button only renders `<salla-product-availability>` for `out-and-notify` (the Twig
  // presenter and the product card map it the same way), so derive it here.
  const { t } = useTranslation();
  const productStatus =
    product.status === 'out' && product.notify_availability?.channels?.length
      ? 'out-and-notify'
      : product.status;
  const soldOut = product.is_out_of_stock && productStatus !== 'out-and-notify';
  // On phones the bar is fixed and starts off-screen; it slides in once the page is live
  // (`product.scss`). Not on `<html class="hydrated">`, which the Twig starter waited for:
  // only `<salla-quick-buy>` sets it, from inside this hidden bar, so the bar showed late or never.
  const visible = useHydrated();
  // Phones only: from `md` up the bar sits inline and `DesktopStickyBar` is the sticky one.
  const trackStickyTap = (e: React.MouseEvent) => {
    if (!redesign || !stickyAddToCart || product.is_out_of_stock || isQuickBuyClick(e)) return;
    if (!(e.target as Element).closest('salla-add-product-button')) return;
    if (!window.matchMedia?.('(max-width: 767px)').matches) return;
    trackProductEvent('sticky_atc_tapped', {
      product_id: product.id,
      device: 'mobile',
      price: product.is_on_sale ? product.sale_price : product.price,
      currency: getActiveCurrency(product.currency),
    });
  };
  return (
    <section
      onClick={trackStickyTap}
      className={`sticky-product-bar bg-transparent${soldOut ? ' sticky-product-bar--sold-out' : ''}${visible ? ' is-visible' : ''}`}
    >
      {/* Live price on the start side, quantity stepper on the end side
          (replaces the standalone price section and the "Quantity" label). */}
      <div className="sticky-product-bar__quantity center-between mb-5">
        <StickyPriceDisplay product={product} priceBump={priceBump} />
        {/* Shown by the sectioned layout on wide screens, where the price is already above. */}
        {redesign && !product.is_hidden_quantity && product.type !== 'booking' && !product.is_out_of_stock && (
          <span className="pdp-quantity-label">{t('pages.products.quantity')}</span>
        )}
        <StickyQuantityField product={product} />
      </div>

      <SallaAddProductButton
        ref={addButtonRef}
        {...(quickBuy ? { quickBuy: true } : {})}
        {...(stickyAddToCart ? { supportStickyBar: true } : {})}
        {...(product.is_require_shipping ? { requiredShipping: true } : {})}
        {...(hasPreorder ? { hasPreOrder: true } : {})}
        amount={
          typeof product.base_currency_price === 'object'
            ? product.base_currency_price.amount
            : product.base_currency_price
        }
        className="mt-5 w-full sticky-product-bar__btn"
        productStatus={productStatus}
        productType={product.type}
        productId={product.id}
        type="submit"
        width="wide"
        {...(product.notify_availability
          ? {
              ...(product.notify_availability.subscribed ? { isSubscribed: true } : {}),
              channels: product.notify_availability.channels.join(','),
              ...(product.notify_availability.subscribed_options
                ? {
                    subscribedOptions: JSON.stringify(
                      product.notify_availability.subscribed_options
                    ),
                  }
                : {}),
              ...(product.notify_availability.options ? { notifyOptionsAvailability: true } : {}),
            }
          : {})}
      >
        {product.add_to_cart_label}
      </SallaAddProductButton>
    </section>
  );
}

/**
 * Theme fork of the engine `AddToCartForm`.
 *
 * Differs from the engine version: the form is a `flex flex-col gap-8` column and its
 * section blocks (weight / size-guide, attachments, price, quantity) render flat:
 * no `bg-white` card padding, no `rounded`, no per-block `mb`. The sticky
 * add-to-cart bar keeps `bg-white` for its mobile fixed-position backdrop (in dark
 * mode it is transparent inline and takes the surface only while floating, product.scss).
 * Upgrade notes: `FORKS.md`.
 */
export function AddToCartForm({
  product,
  stickyAddToCart,
  giftingIntro,
  formStartSlot,
  formEndSlot,
  optionButtons,
}: AddToCartFormProps & {
  /** The redesign's options: buttons for up to six values, a dropdown beyond. */
  optionButtons?: boolean;
}) {
  const { t } = useTranslation();
  const [activeCollapse, setActiveCollapse] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  // Replays the little pulse whenever the figures change (quantity / options).
  const priceBump = usePriceBump(
    product.sale_price,
    product.price,
    product.regular_price,
    product.starting_price
  );

  // Stop the add-to-cart spinner once the cart request resolves (either way).
  // Unsubscribe through the same `cart` reference `on*` used — `off*` finds the
  // wrapper `on*` registered by identity, so re-reading `window.salla.cart.event`
  // fresh in the cleanup wouldn't reliably remove it. Without this, navigating
  // product to product (this component remounts per product) left every prior
  // product's listeners still firing.
  useEffect(() => {
    const stop = () => addButton(formRef.current)?.stop?.();
    const cart = window.salla?.cart?.event;
    cart?.onItemAdded?.(stop);
    cart?.onItemAddedFailed?.(stop);
    return () => {
      cart?.offItemAdded?.(stop);
      cart?.offItemAddedFailed?.(stop);
    };
  }, []);

  // stable ref: an inline arrow re-runs on every render and resets the user's selection
  const optionsRef = useCallback(
    (el: HTMLElement | null) =>
      void (
        el as (HTMLElement & { setOptionsData?: (data: never[]) => void }) | null
      )?.setOptionsData?.(product.options as never[]),
    [product.options]
  );

  // salla-product-options reads its `options` prop only in its constructor (no
  // @Watch), and on first load that constructor runs before sdk.init has set
  // page.id — so its getDetails(page.id) fallback fetches nothing and the options
  // never reflect. Seed page.id (=== product.id) and wait for the SDK to be ready
  // before mounting the element so its fallback resolves on first load too.
  const [optionsReady, setOptionsReady] = useState(false);
  useEffect(() => {
    const salla = window.salla;
    if (!salla) return;
    let alive = true;
    salla.config?.set?.('page.id', product.id);
    Promise.resolve(salla.onReady?.()).finally(() => {
      if (alive) setOptionsReady(true);
    });
    return () => {
      alive = false;
    };
  }, [product.id]);

  const handleCollapseToggle = useCallback((id: string) => {
    setActiveCollapse((current) => (current === id ? null : id));
  }, []);

  const hasPreorder = Boolean(product.has_preorder_campaign && product.preorder);

  // The booking page collects its own order fields after the shopper selects Book now.
  const showProductOptions = product.type !== 'booking' && optionsReady;

  // `has_bundle_products` is a Twig-presenter field: the product API this theme reads
  // (ProductTransformerV2) never sends it, so gate on the group data itself instead.
  const hasBundleSections = Boolean(
    (product as { bundle?: { sections?: unknown[] } }).bundle?.sections?.length
  );

  return (
    <form
      ref={formRef}
      className="form product-form mt-6 flex flex-col gap-8"
      encType="multipart/form-data"
      method="post"
      onClickCapture={(e) => {
        handleQuickBuyClick(e);
        if (optionButtons) handleAddClick(e);
      }}
      onInvalidCapture={optionButtons ? handleInvalid : undefined}
      onSubmit={handleSubmit}
      onChange={(e) => handleChange(e, Boolean(optionButtons))}
    >
      <input type="hidden" name="id" value={product.id} />

      {formStartSlot}

      {showProductOptions && product.options && product.options.length > 0 && (
        <ProductOptionsPanel options={product.options as PanelOption[]}>
          {/* The raw tag, not the React wrapper: the wrapper sets props after the
              element is on the page. With Twilight already loaded the element has
              run by then, finds no options and fetches its own, which lack the
              stock data a digital card's values are listed from. */}
          <salla-product-options
            key={product.id}
            // constructor-only options parse: push data via ref on client remount
            ref={optionsRef}
            options={JSON.stringify(product.options)}
            product-id={product.id}
            // Read once, as the element loads; an older component build keeps the dropdown.
            {...(optionButtons
              ? {
                  config: JSON.stringify({
                    'single-option': { type: 'auto' },
                    'custom-fields': { type: 'card', title: t('pages.products.product_options') },
                  }),
                }
              : {})}
          />
        </ProductOptionsPanel>
      )}

      {hasBundleSections && (
        <SallaMultipleBundleProduct bundleSections={JSON.stringify(product)} />
      )}

      <WeightAndSizeGuideSection
        // The redesign states the weight with the product's codes, above.
        product={optionButtons ? { ...product, weight: null } : product}
      />

      <AttachmentsSection
        product={product}
        activeCollapse={activeCollapse}
        onToggle={handleCollapseToggle}
      />

      {formEndSlot}

      {hasPreorder ? (
        <section className="mt-5">
          <SallaCountDown preOrder={JSON.stringify(product.preorder)} boxed labeled />
        </section>
      ) : null}

      <StickyProductBar
        product={product}
        stickyAddToCart={stickyAddToCart}
        priceBump={priceBump}
        hasPreorder={hasPreorder}
        redesign={Boolean(optionButtons)}
      />

      {product.giftable && (
        <SallaGifting
          className="mt-5"
          widgetSubtitle={giftingIntro}
          productId={product.id}
          {...(product.is_require_shipping ? { physicalProducts: true } : {})}
        />
      )}
    </form>
  );
}
