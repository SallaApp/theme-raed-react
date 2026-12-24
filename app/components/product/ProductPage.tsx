import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { SallaQuickOrder } from '@salla.sa/twilight-components-react/quick-order';
import { SallaOffer } from '@salla.sa/twilight-components-react/offer';
import { HookSlot } from '@salla.sa/twilight-theme-engine/hooks';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';
import { useProduct } from '@salla.sa/twilight-theme-engine/hooks/useProduct';
import { Breadcrumb } from '@salla.sa/twilight-theme-engine/common';
import { PageBlocks } from '@salla.sa/twilight-theme-engine/home';
import { useTwilight } from '@salla.sa/twilight-theme-engine/providers';
import type { BlockScope } from '@salla.sa/twilight-theme-engine/api/home';
import type { ProductPageProps } from '@salla.sa/twilight-theme-engine/routes/product';
import type { Product } from '@salla.sa/twilight-theme-engine/types';
import { ProductGallery } from './ProductGallery';
import { ProductDetails } from './ProductDetails';
import { AddToCartForm } from './AddToCartForm';
import { BlockHookSlot } from '../common';
import { DesktopStickyBar } from './sections/DesktopStickyBar';
import { ProductRedesignLayout } from './sections/ProductRedesignLayout';
import { ProductReviews } from './sections/ReviewsSection';
import { RelatedProducts } from './sections/RelatedSection';
import { pdpLayoutOf } from '../../lib/pdpLayout';
import { trackPdp } from '../../lib/trackPdp';

/**
 * Theme fork of the engine `ProductPage` (wired in from
 * `app/routes/$slug.p$id.tsx`).
 *
 * Same structure as upstream, but renders the theme's flat-markup
 * {@link ProductDetails} / {@link AddToCartForm} and the theme's scroll-carousel
 * {@link ProductsSlider} for the "similar products" block (matching the homepage
 * product cards). The engine's bottom store-wide testimonials block is dropped —
 * `<SallaComments>` already covers product reviews on this page.
 *
 * Upgrade notes: `FORKS.md`.
 */
export function ProductPage({ product: initialProduct, page }: ProductPageProps) {
  const { theme } = useTwilight();
  const { product } = useProduct(initialProduct);
  const layout = pdpLayoutOf((theme?.settings as { pdp_layout?: unknown } | undefined)?.pdp_layout);
  const stickyAddToCart = theme?.settings?.sticky_add_to_cart !== false;
  const blockScope = useMemo(() => ({ product_id: product.id }), [product.id]);

  useEffect(() => {
    trackPdp('pdp_viewed', { product_id: product.id, layout, sticky_enabled: stickyAddToCart });
    // Once per product: the settings don't change while it is open.
  }, [product.id]);

  // The Twig storefront bootstraps `salla.config` with `user.can_comment`; the
  // React SDK init doesn't, so it's `null` and `<salla-comment-form>` (and the
  // `<salla-comments>` container gate) render empty even for eligible buyers.
  // The engine *does* expose the same flag as `store.settings.product
  // .user_can_comment` — copy it across before the lazy comments block mounts.
  useEffect(() => {
    const salla = window.salla;
    if (!salla?.config?.set) return;
    if (salla.config.get('user.can_comment') != null) return;
    const canComment = salla.config.get('store.settings.product.user_can_comment');
    if (typeof canComment !== 'boolean') return;
    salla.config.set('user', { ...(salla.config.get('user') || {}), can_comment: canComment });
  }, []);

  // The engine breadcrumb replaces the product's category crumb with the page
  // you came from (a stored "referrer"). Drop it — synchronously, before
  // `<Breadcrumb>` mounts and reads it — so the real Home › Category › Product
  // trail shows. Guarded: `window` doesn't exist during SSR.
  useState(() => {
    if (typeof window === 'undefined') return;
    try {
      window.sessionStorage?.removeItem('breadcrumb-referrer');
    } catch {
      /* sessionStorage unavailable (private mode) */
    }
  });

  // Breadcrumb and the `product:start` hook, at the top of the page's container.
  const head = (
    <>
      {theme?.settings?.product_show_breadcrumbs !== false && <Breadcrumb page={page} />}
      <HookSlot name="product:start" />
    </>
  );

  return (
    // Keyed Fragment (not a wrapper <div>): remounts the whole subtree on a
    // product → product navigation so gallery / form state resets, without
    // adding a node between `#main-content` and the page's sections.
    <Fragment key={product.id}>
      {/* App-block hook `product.single.before_product_info` — above the gallery / info grid */}
      <BlockHookSlot
        name="product.single.before_product_info"
        wrapper="s-before-product-info"
        className="!mt-0"
        scope={blockScope}
      />

      {layout === 'new' ? (
        <RedesignedBody product={product} scope={blockScope} head={head} stickyAddToCart={stickyAddToCart} />
      ) : (
        <ClassicBody
          product={product}
          initialProduct={initialProduct}
          scope={blockScope}
          head={head}
        />
      )}

      <HookSlot name="product:end" />
    </Fragment>
  );
}

interface BodyProps {
  product: Product;
  scope: BlockScope;
  head: ReactNode;
}

/** The new design (`pdp_layout`: new), with its desktop sticky add-to-cart bar. */
function RedesignedBody({ stickyAddToCart, ...props }: BodyProps & { stickyAddToCart: boolean }) {
  const pageRef = useRef<HTMLDivElement>(null);
  return (
    <>
      <ProductRedesignLayout {...props} pageRef={pageRef} />
      <DesktopStickyBar product={props.product} enabled={stickyAddToCart} pageRef={pageRef} />
    </>
  );
}

/** The page as it was before the redesign (`pdp_layout`: classic). */
function ClassicBody({ product, initialProduct, scope, head }: BodyProps & { initialProduct: Product }) {
  const { theme } = useTwilight();
  const { t } = useTranslation();
  return (
    <>
      <div className="container">
        {head}

        <div className="flex flex-col items-start md:flex-row" id={`product-${product.id}`}>
          <ProductGallery product={product} />

          <div className="main-content md:sticky md:overflow-hidden md:top-24 w-full md:w-2/4 md:pb-16">
            <HookSlot name="product:details.start" />
            {/* Loader product: like Twig, the header price stays the unit price; only the SKU and barcode are live */}
            <ProductDetails
              product={initialProduct}
              sku={product.sku}
              barcode={product.barcode}
              showTags={theme.settings.show_tags}
            />
            <HookSlot name="product:details.end" />

            <HookSlot name="product:single.form.start" />
            <AddToCartForm product={product} stickyAddToCart={theme.settings.sticky_add_to_cart !== false} />
            <HookSlot name="product:single.form.end" />
            {/* Twig renders this hook and its merchant blocks after the form */}
            <HookSlot name="product:single.description.end" context={{ product }} />
            <PageBlocks hook="product:single.description.end" scope={scope} />

            <SallaQuickOrder className="mt-5 md:-mb-2 block" />
          </div>
        </div>

        <SallaOffer />
      </div>

      {/* App-block hook `product.single.before_customer_reviews` — between the info and the reviews */}
      <BlockHookSlot
        name="product.single.before_customer_reviews"
        wrapper="s-before-reviews"
        scope={scope}
      />

      <ProductReviews productId={product.id} />

      {/* App-block hook `product.single.before_product_recommendations` — between the reviews and related */}
      <BlockHookSlot
        name="product.single.before_product_recommendations"
        wrapper="s-before-related"
        scope={scope}
      />

      <RelatedProducts productId={product.id} title={t('pages.products.similar_products')} />

      {/* App-block hook `product.single.after_product_recommendations` — end of the product page */}
      <BlockHookSlot
        name="product.single.after_product_recommendations"
        wrapper="s-after-related"
        scope={scope}
      />
    </>
  );
}
