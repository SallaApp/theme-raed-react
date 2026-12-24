import { useMemo, useRef, useState, type ComponentProps, type CSSProperties } from 'react';
import { SallaComments } from '@salla.sa/twilight-components-react/comments';
import { SallaOffer } from '@salla.sa/twilight-components-react/offer';
import { SallaQuickOrder } from '@salla.sa/twilight-components-react/quick-order';
import { SallaSocialShare } from '@salla.sa/twilight-components-react/social-share';
import { getActiveCurrency } from '@salla.sa/twilight-theme-engine/api/client';
import { Breadcrumb, RenderWhenVisible } from '@salla.sa/twilight-theme-engine/common';
import { PageBlocks } from '@salla.sa/twilight-theme-engine/home';
import { HookSlot } from '@salla.sa/twilight-theme-engine/hooks';
import { useComments } from '@salla.sa/twilight-theme-engine/hooks/useComments';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';
import {
  ProductBrandCard,
  ProductDelivery,
  ProductInstallments,
  ProductMediaShortcuts,
  ProductOverview,
  ProductRatingCard,
  ProductRewardCard,
  ProductSavings,
  ProductStickyBar,
  ProductSummary,
  ProductTopReview,
  useRecentlyViewedIds,
} from '@salla.sa/twilight-theme-engine/product';
import { useTwilight } from '@salla.sa/twilight-theme-engine/providers';
import type { ProductPageProps } from '@salla.sa/twilight-theme-engine/routes/product';
import { useHydrated } from '../../hooks/useHydrated';
import { useMobileViewport } from '../../hooks/useMobileViewport';
import { BlockHookSlot } from '../common';
import { ProductsSlider } from '../home';
import { AddToCartForm } from './AddToCartForm';
import { toArabicPrice } from './PriceAmount';
import { ProductDescription, TitleWishlistButton } from './ProductDetails';
import { ProductGallery } from './ProductGallery';
import { ProductMetadata } from './ProductMetadata';

/** Start below-the-fold fetches well before the section enters the viewport (CLS). */
const BELOW_FOLD = '800px 0px';
/** Buttons for up to six values and a dropdown beyond; the custom fields in one card. */
const optionsConfig = (title: string) =>
  JSON.stringify({ 'single-option': { type: 'auto' }, 'custom-fields': { type: 'card', title } });

/** A savings card leads to the offers below. */
const showOffers = () =>
  document
    .querySelector('.pdp-section--offers:not(:empty)')
    ?.scrollIntoView({ behavior: 'smooth', block: 'start' });

/**
 * The redesigned product page (`pdp_new_design`). Each `.pdp-section` is one block;
 * an empty one draws nothing. Styles: `04-components/pdp.scss`.
 */
export function ProductRedesign({ product, page }: ProductPageProps) {
  const { theme, store } = useTwilight();
  const { t } = useTranslation();
  const hydrated = useHydrated();
  const isMobile = useMobileViewport();
  const { commentsKey } = useComments();
  const recentlyViewed = useRecentlyViewedIds(product.id);
  const pageRef = useRef<HTMLDivElement>(null);
  const galleryRef = useRef<HTMLDivElement>(null);
  const scope = useMemo(() => ({ product_id: product.id }), [product.id]);
  // The design states the weight with the product's codes, not in the form.
  const formProduct = useMemo(() => ({ ...product, weight: undefined }), [product]);
  const sticky = theme.settings.sticky_add_to_cart !== false;
  const rated = Boolean(product.rating?.count);
  // Only claims the store's data backs: there is none for returns or authenticity.
  const securePayment = Boolean(
    (store?.settings as { is_salla_gateway?: boolean } | undefined)?.is_salla_gateway
  );
  // Read by the stylesheet: the "Quantity" label beside the stepper, and the price that
  // phones write inside "Add to cart". An unset value draws nothing.
  const barPrice = String(
    (product.is_on_sale ? product.sale_price : (product.starting_price ?? product.price)) ?? ''
  );
  // Not while it is only a "starting from" figure: the chosen option sets the price.
  const priced =
    Number(barPrice) > 0 &&
    (product.is_on_sale || !product.starting_price) &&
    !product.is_out_of_stock &&
    (product.type as string) !== 'donating';
  const currency = getActiveCurrency(product.currency);
  const formStyle = {
    ...(!product.is_hidden_quantity && product.type !== 'booking' && !product.is_out_of_stock
      ? { '--pdp-quantity-label': JSON.stringify(t('pages.products.quantity')) }
      : {}),
    ...(priced
      ? {
          '--pdp-bar-price': JSON.stringify(
            store.settings?.arabic_numbers_enabled ? toArabicPrice(barPrice) : barPrice
          ),
          // The stylesheet writes the riyal sign itself.
          ...(currency === 'SAR' ? {} : { '--pdp-bar-currency': JSON.stringify(currency) }),
        }
      : {}),
  } as CSSProperties;

  return (
    <>
      <BlockHookSlot
        name="product.single.before_product_info"
        wrapper="s-before-product-info"
        className="!mt-0"
        scope={scope}
      />

      <div ref={pageRef} className="contents">
        <div className="container">
          {theme.settings.product_show_breadcrumbs !== false && <Breadcrumb page={page} />}
          <HookSlot name="product:start" />

          <div
            className="pdp-grid flex flex-col items-start md:flex-row"
            id={`product-${product.id}`}
          >
            <div ref={galleryRef} className="pdp-gallery relative w-full shrink-0 md:w-2/4">
              <ProductMediaShortcuts product={product} galleryRef={galleryRef} />
              <ProductGallery
                product={product}
                afterSlider={<ProductOverview product={product} />}
              />
            </div>

            <div
              className="main-content pdp-area--info w-full md:sticky md:top-24 md:w-2/4 md:overflow-hidden md:pb-16"
              style={formStyle}
            >
              <HookSlot name="product:details.start" />
              <div className="pdp-section pdp-section--summary">
                <ProductSummary
                  product={product}
                  showTags={theme.settings.show_tags}
                  titleActions={<TitleWishlistButton productId={Number(product.id)} />}
                  afterPrice={
                    <>
                      <ProductInstallments product={product} />
                      <ProductSavings product={product} onSelect={showOffers} />
                    </>
                  }
                >
                  <ProductDescription product={product} />
                  {product.has_metadata && (!hydrated || isMobile) && (
                    <ProductMetadata className="mb-3 md:hidden" />
                  )}
                </ProductSummary>
              </div>
              <HookSlot name="product:details.end" />

              <HookSlot name="product:single.form.start" />
              <div className="pdp-section pdp-section--purchase">
                <AddToCartForm
                  product={formProduct}
                  stickyAddToCart={sticky}
                  optionsConfig={optionsConfig(t('pages.products.product_options'))}
                />
                <ProductTopReview product={product} href="#pdp-reviews" />
                {securePayment && !product.is_out_of_stock ? (
                  <ul className="pdp-trust">
                    <li>
                      <i className="sicon-lock" aria-hidden="true" />
                      {t('pages.products.secure_payment')}
                    </li>
                  </ul>
                ) : null}
              </div>
              <HookSlot name="product:single.form.end" />
              <HookSlot name="product:single.description.end" context={{ product }} />
              <PageBlocks hook="product:single.description.end" scope={scope} />

              <div className="pdp-section pdp-section--delivery">
                <ProductDelivery
                  product={product}
                  fallbackEstimate={t('pages.products.delivery_estimate_range')}
                />
              </div>
              <ProductRewardCard product={product} />
              <SallaQuickOrder className="block" />
              <div className="pdp-share">
                <span>{t('pages.products.share_product')}</span>
                <SallaSocialShare aria-label={t('pages.products.share_product')} />
              </div>
            </div>
          </div>
        </div>

        <div className="pdp-section pdp-section--offers">
          <div className="container">
            <SallaOffer />
          </div>
        </div>
        <BlockHookSlot
          name="product.single.before_customer_reviews"
          wrapper="s-before-reviews"
          scope={scope}
        />
        {store.settings?.rating?.show_on_product && (
          <RenderWhenVisible
            rootMargin={BELOW_FOLD}
            estimatedHeight="0px"
            className="s-block--full-bg"
            id="pdp-reviews"
          >
            <div className={`container pdp-reviews${rated ? ' pdp-reviews--rated' : ''}`}>
              {rated && <ProductRatingCard product={product} />}
              <SallaComments
                key={commentsKey}
                itemId={product.id}
                type={'product' as never}
                hideTitle
                hideWhenEmpty
              />
            </div>
          </RenderWhenVisible>
        )}
        <BlockHookSlot
          name="product.single.before_product_recommendations"
          wrapper="s-before-related"
          scope={scope}
        />
        <ProductBrandCard brand={product.brand} />
        <HookSlot name="product:related.start" />
        <LazySlider
          title={t('pages.products.similar_products')}
          products={{ source: 'related', source_value: product.id }}
        />
        <HookSlot name="product:related.end" />
        <LazySlider title={t('pages.products.best_sellers')} products={{ source: 'sales' }} />
        {recentlyViewed.length > 0 && (
          <LazySlider
            title={t('pages.products.recently_viewed')}
            products={{ source: 'selected', source_value: recentlyViewed }}
          />
        )}
        <BlockHookSlot
          name="product.single.after_product_recommendations"
          wrapper="s-after-related"
          scope={scope}
        />
      </div>

      <ProductStickyBar product={product} enabled={sticky} pageRef={pageRef} />
      <HookSlot name="product:end" />
    </>
  );
}

/** A products slider fetched as it nears the screen, and gone when it has no products. */
function LazySlider({
  title,
  products,
}: {
  title: string;
  products: ComponentProps<typeof ProductsSlider>['data']['products'];
}) {
  const [count, setCount] = useState<number | null>(null);
  if (count === 0) return null;
  return (
    <RenderWhenVisible rootMargin={BELOW_FOLD} estimatedHeight="0px">
      <div className="container">
        <ProductsSlider data={{ products, title, display_all_url: '' }} onResolve={setCount} />
      </div>
    </RenderWhenVisible>
  );
}
