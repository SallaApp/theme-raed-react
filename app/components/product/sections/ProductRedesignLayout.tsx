import type { ReactNode, Ref } from 'react';
import { SallaOffer } from '@salla.sa/twilight-components-react/offer';
import { HookSlot } from '@salla.sa/twilight-theme-engine/hooks';
import { PageBlocks } from '@salla.sa/twilight-theme-engine/home';
import { useTwilight } from '@salla.sa/twilight-theme-engine/providers';
import type { BlockScope } from '@salla.sa/twilight-theme-engine/api/home';
import type { Product } from '@salla.sa/twilight-theme-engine/types';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';
import {
  ProductDelivery,
  ProductInstallments,
  ProductSavings,
} from '@salla.sa/twilight-theme-engine/product';
import { BlockHookSlot } from '../../common';
import { ProductDetails } from '../ProductDetails';
import { ProductGallery } from '../ProductGallery';
import { PurchaseExtras, PurchaseSection } from './PurchaseSection';
import { RelatedSection } from './RelatedSection';
import { ReviewsSection } from './ReviewsSection';

/**
 * One block of the page in its frame. The frame carries the block's name for the
 * theme's CSS (dividers, spacing) and tests.
 */
function Frame({
  name,
  className,
  children,
}: {
  name: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={`pdp-section pdp-section--${name}${className ? ` ${className}` : ''}`}
      data-pdp-section={name}
    >
      {children}
    </div>
  );
}

/** A savings card leads to the offers below. */
const showOffers = () =>
  document
    .querySelector('.pdp-section--offers:not(:empty)')
    ?.scrollIntoView({ behavior: 'smooth', block: 'start' });

/** Theme hooks between blocks. `contents`: no box of its own, so it adds no gap. */
function Hooks({ children }: { children: ReactNode }) {
  return <div className="pdp-hooks contents">{children}</div>;
}

/**
 * The redesigned product page: the gallery and the info column side by side on
 * desktop (one column on phones), then the full-width blocks below both.
 */
export function ProductRedesignLayout({
  product,
  scope,
  head,
  pageRef,
}: {
  product: Product;
  /** The merchant blocks' scope on this page. */
  scope: BlockScope;
  /** Drawn at the top of the page's container, above the gallery and info (breadcrumb). */
  head?: ReactNode;
  /** A handle on the page for the sticky bar. */
  pageRef?: Ref<HTMLDivElement>;
}) {
  const { theme } = useTwilight();
  const { t } = useTranslation();
  return (
    <div ref={pageRef} className="contents">
      <div className="container">
        {head}

        <div className="pdp-grid flex flex-col items-start md:flex-row" id={`product-${product.id}`}>
          {/* `contents`: the gallery sizes and pins itself against this row (its
              own `md:!w-2/4` and `md:sticky`), as it did with no frame around it. */}
          <Frame name="gallery" className="contents">
            <ProductGallery product={product} redesign />
          </Frame>

          <div className="main-content pdp-area pdp-area--info md:sticky md:overflow-hidden md:top-24 w-full md:w-2/4 md:pb-16">
            <Hooks>
              <HookSlot name="product:details.start" />
            </Hooks>
            <Frame name="summary">
              <ProductDetails
                product={product}
                showTags={theme.settings.show_tags}
                designOrder
                // The design draws these under the price.
                afterPrice={
                  <>
                    <Frame name="installments">
                      <ProductInstallments product={product} />
                    </Frame>
                    <Frame name="savings">
                      <ProductSavings product={product} onSelect={showOffers} />
                    </Frame>
                  </>
                }
              />
            </Frame>
            <Hooks>
              <HookSlot name="product:details.end" />
              <HookSlot name="product:single.form.start" />
            </Hooks>
            <Frame name="purchase">
              <PurchaseSection product={product} />
            </Frame>
            <Hooks>
              <HookSlot name="product:single.form.end" />
              {/* Twig renders this hook and its merchant blocks after the form */}
              <HookSlot name="product:single.description.end" context={{ product }} />
              <PageBlocks hook="product:single.description.end" scope={scope} />
            </Hooks>
            <Frame name="delivery">
              <ProductDelivery
                product={product}
                // The design's range, for a product that ships when the store sends no date.
                fallbackEstimate={t('pages.products.delivery_estimate_range')}
              />
            </Frame>
            <PurchaseExtras product={product} />
          </div>
        </div>
      </div>

      <div className="pdp-area pdp-area--full">
        <Frame name="offers">
          <div className="container">
            <SallaOffer />
          </div>
        </Frame>
        {/* App-block hooks `product.single.before_customer_reviews`, `before_product_recommendations`, `after_…` */}
        <Hooks>
          <BlockHookSlot name="product.single.before_customer_reviews" wrapper="s-before-reviews" scope={scope} />
        </Hooks>
        <Frame name="reviews">
          <ReviewsSection product={product} />
        </Frame>
        <Hooks>
          <BlockHookSlot name="product.single.before_product_recommendations" wrapper="s-before-related" scope={scope} />
        </Hooks>
        <Frame name="related">
          <RelatedSection product={product} />
        </Frame>
        <Hooks>
          <BlockHookSlot name="product.single.after_product_recommendations" wrapper="s-after-related" scope={scope} />
        </Hooks>
      </div>
    </div>
  );
}
