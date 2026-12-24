import type { ReactNode } from 'react';
import { Fragment, useRef, useState, type MouseEvent } from 'react';
import { HookSlot } from '@salla.sa/twilight-theme-engine/hooks';
import { HookName } from '@salla.sa/twilight-theme-engine/types/hooks';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';
import { useTwilight } from '@salla.sa/twilight-theme-engine/providers';
import { getActiveCurrency } from '@salla.sa/twilight-theme-engine/api/client';
import { useWishlist } from '@salla.sa/twilight-theme-engine/hooks/useWishlist';
import { Link, Image } from '@salla.sa/twilight-theme-engine/common';
import { formatSallaPlural } from '@salla.sa/twilight-theme-engine/utils';
import type { Product } from '@salla.sa/twilight-theme-engine/types';
import { SallaRatingStars } from '@salla.sa/twilight-components-react/rating-stars';
import { SallaSocialShare } from '@salla.sa/twilight-components-react/social-share';
import { SallaInstallment } from '@salla.sa/twilight-components-react/installment';
import { useHydrated } from '../../hooks/useHydrated';
import { useMobileViewport } from '../../hooks/useMobileViewport';
import { youtubeFacades } from '../../lib/descriptionVideos';
import { canSwitchScope } from '../../lib/storeSwitchers';
import { trackProductEvent } from '@salla.sa/twilight-theme-engine/product';
import { ProductMetadata } from './ProductMetadata';
import { WishlistHeartButton } from './WishlistHeartButton';
import { PriceAmount } from './PriceAmount';

interface ProductDetailsProps {
  product: Product;
  /** Live SKU of the selected variant; defaults to `product.sku`. */
  sku?: string | null;
  /** Live barcode of the selected variant; defaults to `product.barcode`. */
  barcode?: string | null;
  showTags?: boolean;
  /** The redesign's order (sectioned layout): SKU / barcode under the title, stock under the price. */
  designOrder?: boolean;
  /** Drawn right under the price (redesign only). */
  afterPrice?: ReactNode;
}

/**
 * Theme fork of the engine `ProductDetails`.
 *
 * Differs from the engine version: the data-column blocks (title, SKU row,
 * availability, sold / remaining quantity) render flat: no `bg-white`, no
 * `rounded`, no card padding. The `.product-form` `gap` / element `mb`
 * classes control the vertical rhythm. The brand is a text link (STD-18810 AC1),
 * not the engine's logo image. Upgrade notes: `FORKS.md`.
 */
export function ProductDetails({
  product,
  sku = product.sku,
  barcode = product.barcode,
  showTags = true,
  designOrder = false,
  afterPrice,
}: ProductDetailsProps) {
  const { t } = useTranslation();
  const { store } = useTwilight();
  const hydrated = useHydrated();
  const isMobile = useMobileViewport();

  // Context for all product hooks - contains product data
  const productHookContext = { product };

  const identifiers = designOrder ? (
    (product.category?.name || sku || barcode || product.weight) && (
      <dl
        className="mb-2.5 flex flex-wrap gap-x-6 gap-y-1 text-sm text-gray-500"
        data-testid="pdp-identifiers"
      >
        {product.category?.name && (
          <div className="flex gap-1">
            <dt>{t('pages.products.category')}:</dt>
            <dd>
              <Link className="text-gray-800 underline" to={product.category.url || '#'}>
                {product.category.name}
              </Link>
            </dd>
          </div>
        )}
        {[
          ['barcode', barcode],
          ['sku', sku],
          ['weight', product.weight],
        ].map(([key, value]) =>
          value ? (
            <div className="flex gap-1" key={key}>
              <dt>{t(`pages.products.${key}`)}:</dt>
              <dd className="text-unicode text-gray-800">{value}</dd>
            </div>
          ) : null
        )}
      </dl>
    )
  ) : (
    <>
      {sku && (
        <div className="mb-4 flex justify-between sm:grid sm:grid-cols-3">
          <div className="flex items-center">
            <i className="sicon-barcode mx-1"></i>
            {t('pages.products.sku')}
          </div>
          <div className="text-unicode">{sku}</div>
        </div>
      )}

      {barcode && (
        <div className="mb-4 flex justify-between sm:grid sm:grid-cols-3">
          <div className="flex items-center">
            <i className="sicon-barcode mx-1"></i>
            {t('pages.products.barcode')}
          </div>
          <div className="text-unicode">{barcode}</div>
        </div>
      )}
    </>
  );

  const stock = (
    <>
      {designOrder ? <SoldAndLeft product={product} /> : <ProductQuantityInfo product={product} />}

      {!designOrder && identifiers}

      {designOrder && product.show_availability && canSwitchScope(store?.scope) && (
        <p className="mb-2.5 flex items-center gap-2 text-sm" data-testid="pdp-branches">
          <span className="sicon-location" aria-hidden="true" />
          {t('pages.products.availability')}
          <button
            type="button"
            className="underline"
            onClick={() =>
              window.salla?.event?.dispatch('scopes::open', {
                mode: 'availability',
                product_id: String(product.id),
              })
            }
          >
            {t('pages.products.select_branch')}
          </button>
        </p>
      )}

      {!designOrder && product.show_availability && canSwitchScope(store?.scope) && (
        <section className="mb-5 last:mb-0">
          <div className="center-between">
            <span className="flex items-center text-base">
              <span className="sicon-location rtl:ml-1 ltr:mr-1"></span>
              <span className="inline-block">{t('pages.products.availability')}</span>
            </span>
            <div className="mt-1 sm:mt-0 sm:col-span-2 text-end">
              <div className="flex rtl:space-x-reverse space-x-3">
                {/* A button, not `href="#!"`: it opens the branch picker and leaves the URL
                    and history alone. `with-arrow` turns the arrow to the right in LTR (`ltr.scss`). */}
                <button
                  type="button"
                  onClick={() =>
                    window.salla?.event?.dispatch('scopes::open', {
                      mode: 'availability',
                      product_id: String(product.id),
                    })
                  }
                  className="group with-arrow text-primary flex items-center justify-center"
                >
                  <span>{t('pages.products.select_branch')}</span>
                  <span className="sicon-keyboard_arrow_left ms-2 transition-transform rtl:group-hover:-translate-x-1 ltr:group-hover:translate-x-1"></span>
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {designOrder && <InStock product={product} />}
    </>
  );

  return (
    <>
      <HookSlot name={HookName.PRODUCT_DESCRIPTION_START} context={productHookContext} />

      {designOrder && product.brand?.logo && (
        <img
          className="pdp-brand-logo mb-2 h-8 w-8 rounded object-contain"
          src={product.brand.logo}
          alt={product.brand.name ?? ''}
          width={32}
          height={32}
        />
      )}

      {!designOrder && product.brand?.name && (
        <div className="product-brand mb-5 w-12">
          <Link className="brand-logo" to={product.brand.url || '#'} title={product.brand.name}>
            <Image
              className="max-h-full"
              objectFit="contain"
              src={product.brand.logo}
              title={product.brand.name}
              alt={product.brand.name}
              aspectRatio="1/1"
            />
          </Link>
        </div>
      )}

      <div className="mb-2.5 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl md:text-2xl leading-10 font-bold text-gray-800">{product.name}</h1>
          {product.subtitle && (
            <h2 className="product-entry__sub-title text-sm text-gray-500 leading-6 font-normal">
              {product.subtitle}
            </h2>
          )}
        </div>

        {/* share + wishlist, pulled up beside the title on the end side.
            On mobile these move to the gallery overlay bar (`ProductGallery`),
            so this copy is hidden — see `product.scss`. */}
        <div className="product-details__title-actions flex shrink-0">
          <SallaSocialShare className="inline-flex" aria-label="social share" />

          <TitleWishlistButton productId={Number(product.id)} />
        </div>
      </div>

      {designOrder && identifiers}

      {designOrder && product.brand?.name && (
        <p className="mb-2.5 text-sm text-gray-500">
          {t('pages.products.brand')}:{' '}
          <Link
            className="product-brand font-bold text-gray-800 underline"
            to={product.brand.url || '#'}
            title={product.brand.name}
          >
            {product.brand.name}
          </Link>
        </p>
      )}

      {!designOrder && product.rating && (
        <div className="product-details__rating">
          <SallaRatingStars value={product.rating.stars} reviews={product.rating.count} />
        </div>
      )}

      {!designOrder && product.is_taxable && (
        <small className="color-grey">{t('pages.products.tax_included')}</small>
      )}

      {designOrder && product.rating && product.rating.count > 0 && (
        <a
          href="#pdp-reviews"
          className="product-details__rating block mb-2.5 w-fit"
          data-testid="pdp-rating-link"
          onClick={() => {
            trackProductEvent('rating_link_tapped', { product_id: Number(product.id) });
          }}
        >
          <span className="inline-flex items-center gap-2">
            <span className="text-lg font-medium text-gray-600" data-testid="pdp-rating-average">
              {Number(product.rating.stars).toFixed(1)}
            </span>
            <SallaRatingStars value={product.rating.stars} reviews={product.rating.count} />
          </span>
        </a>
      )}

      {designOrder ? <DesignPrice product={product} /> : <ProductPrice product={product} />}

      {designOrder && afterPrice && <div className="pdp-after-price">{afterPrice}</div>}

      {designOrder && stock}

      <ProductDescription product={product} />

      {/* Metadata / specs — mobile only. On `md`+ it renders under the gallery
          slider instead (`ProductGallery`) — same hydration-gated mounting
          there, so together the two never run two `<SallaMetadata>` instances
          at once past first paint; see the comment on that copy. */}
      {product.has_metadata && (!hydrated || isMobile) && (
        <ProductMetadata className="mb-3 md:hidden" />
      )}

      {!!product.tags?.length && showTags && designOrder && (
        <div className="mb-3 flex flex-wrap gap-2" data-testid="pdp-tags">
          {product.tags.map((tag) => (
            <Link
              key={tag.name}
              to={tag.url}
              className="rounded-full bg-gray-100 px-3 py-1 text-xs text-gray-600 hover:text-primary dark:bg-white/10"
            >
              #{tag.name}
            </Link>
          ))}
        </div>
      )}

      {!!product.tags?.length && showTags && !designOrder && (
        <div className="mb-3">
          {product.tags.map((tag, index, tags) => (
            <Fragment key={tag.name}>
              <Link
                to={tag.url}
                className="rtl:ml-2 ltr:mr-2 inline-flex text-gray-500 hover:text-primary underline text-sm mb-1"
              >
                {tag.name}
              </Link>
              {index < tags.length - 1 && ','}
            </Fragment>
          ))}
        </div>
      )}

      {!designOrder && stock}

      <HookSlot name={HookName.PRODUCT_DESCRIPTION} context={productHookContext} />

      {/* The sectioned layout draws installments in their own section. */}
      {!designOrder && (
        <SallaInstallment
          price={String(
            typeof product.base_currency_price === 'object'
              ? product.base_currency_price.amount
              : product.base_currency_price
          )}
        />
      )}
    </>
  );
}

function TitleWishlistButton({ productId }: { productId: number }) {
  const { t } = useTranslation();
  const wishlist = useWishlist();

  return (
    <WishlistHeartButton
      productId={productId}
      pressed={wishlist.has(productId)}
      className={`btn--wishlist animated hidden sm:inline-flex ${wishlist.has(productId) ? 'is-added' : 'not-added'}`}
      onClick={() => window.salla?.wishlist.toggle(productId)}
      ariaLabel={t('pages.products.add_to_wishlist', 'Add to wishlist')}
    />
  );
}

/** The price as the page always drew it (classic layout). */
function ProductPrice({ product }: { product: Product }) {
  const { t } = useTranslation();
  // The API converts the amounts but still labels them in the store's own currency.
  const priceCurrency = getActiveCurrency(product.currency);

  return (
    <div className="flex whitespace-nowrap gap-4 items-center mb-2.5">
      <div
        className={`${product.is_on_sale ? '' : 'hidden'} space-x-2 rtl:space-x-reverse whitespace-nowrap`}
      >
        <p className="text-red-800 font-bold text-xl inline-block">
          <PriceAmount amount={product.sale_price} currency={priceCurrency} />
        </p>
        <span className="text-gray-500 line-through">
          <PriceAmount amount={product.regular_price} currency={priceCurrency} />
        </span>
      </div>
      <div className={`gap-4 ${product.is_on_sale ? 'hidden' : 'flex'}`}>
        {/* A ternary, not `&&`: a starting price of 0 would print a stray "0". */}
        {product.starting_price ? <span>{t('pages.products.starting_price')}</span> : null}
        <p className="font-bold text-xl inline-block">
          <PriceAmount amount={product.starting_price ?? product.price} currency={priceCurrency} />
        </p>
      </div>
    </div>
  );
}

/** The price as the redesign draws it (sections layout): the saving and the tax note with it. */
function DesignPrice({ product }: { product: Product }) {
  const { t } = useTranslation();
  // The API converts the amounts but still labels them in the store's own currency.
  const priceCurrency = getActiveCurrency(product.currency);

  // The API never sends a useful `discount_percentage`; derive both from the prices.
  const saved =
    product.is_on_sale && product.regular_price != null && product.sale_price != null
      ? product.regular_price - product.sale_price
      : 0;
  const savedPercent = saved > 0 && product.regular_price
    ? Math.round((saved / product.regular_price) * 100)
    : 0;

  const current = product.is_on_sale ? product.sale_price : (product.starting_price ?? product.price);

  return (
    <div className="mb-2.5" data-testid="pdp-price">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        {/* A ternary, not `&&`: a starting price of 0 would print a stray "0". */}
        {!product.is_on_sale && product.starting_price ? (
          <span className="text-sm text-gray-500">{t('pages.products.starting_price')}</span>
        ) : null}
        <p className="text-2xl font-bold text-gray-800" data-testid="pdp-price-current">
          <PriceAmount amount={current} currency={priceCurrency} />
        </p>
        {product.is_on_sale && (
          <span className="text-gray-500 line-through" data-testid="pdp-price-was">
            <PriceAmount amount={product.regular_price} currency={priceCurrency} />
          </span>
        )}
        {saved > 0 && (
          <span
            className="rounded-full bg-green-100 px-2.5 py-0.5 text-sm font-medium text-green-800"
            data-testid="pdp-save-badge"
          >
            {t('pages.products.save')} <PriceAmount amount={saved} currency={priceCurrency} />
            {' · '}
            <bdi dir="ltr">-{savedPercent}%</bdi>
          </span>
        )}
      </div>
      {product.is_taxable && (
        <small className="mt-1 block text-gray-500" data-testid="pdp-tax-note">
          {t('pages.products.tax_included')}
        </small>
      )}
    </div>
  );
}

/** An `<iframe>` start tag; quoted values may hold `>`. */
const IFRAME_TAG = /<iframe\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi;

/** Embedded players (YouTube, Vimeo, maps) load only when scrolled near, unless the merchant set `loading`. */
function lazyIframes(html: string): string {
  return html.replace(IFRAME_TAG, (tag) =>
    /\sloading\s*=/i.test(tag.replace(/"[^"]*"|'[^']*'/g, '""'))
      ? tag
      : tag.replace(/^<iframe/i, '<iframe loading="lazy"')
  );
}

function ProductDescription({ product }: { product: Product }) {
  const { t } = useTranslation();
  const [isExpanded, setIsExpanded] = useState(false);
  const articleRef = useRef<HTMLElement>(null);
  // YouTube videos the shopper pressed play on; the rest stay thumbnails.
  const [playingVideos, setPlayingVideos] = useState<ReadonlySet<number>>(() => new Set());

  if (!product.description) return null;

  const description = youtubeFacades(
    lazyIframes(product.description.replace(/&nbsp;/g, '\n')),
    playingVideos,
    t('pages.products.play_video', 'Play video')
  );

  // One listener for every thumbnail in the merchant's HTML.
  const playVideo = (event: MouseEvent<HTMLElement>) => {
    const facade = (event.target as Element).closest?.('[data-video-index]');
    if (!facade) return;
    const index = Number(facade.getAttribute('data-video-index'));
    setPlayingVideos((current) => new Set(current).add(index));
  };

  if (product.has_read_more) {
    return (
      <div className="product__description leading-7 mb-3">
        <article
          ref={articleRef}
          className="article article--main relative leading-8 overflow-hidden transition-[max-height] duration-300 py-4 focus:outline-none"
          id="more-content"
          tabIndex={-1}
          style={{ maxHeight: isExpanded ? 'none' : '5.25rem' }}
          onClick={playVideo}
          dangerouslySetInnerHTML={{ __html: description }}
        />
        {/* Fades out once used, so it is also `inert`; focus moves to the text it revealed
            rather than dropping to the top of the page. */}
        <button
          type="button"
          id="btn-show-more"
          aria-expanded={isExpanded}
          aria-controls="more-content"
          inert={isExpanded}
          className={`link--primary inline-block mt-2 cursor-pointer bg-transparent border-0 p-0 ${isExpanded ? 'is-expanded' : ''}`}
          onClick={() => {
            setIsExpanded(true);
            articleRef.current?.focus({ preventScroll: true });
          }}
        >
          {t('pages.products.read_more')}
        </button>
      </div>
    );
  }

  return (
    <div className="product__description leading-7 mb-3">
      <article
        className="article--main pb-1"
        onClick={playVideo}
        dangerouslySetInnerHTML={{ __html: description }}
      />
    </div>
  );
}

function ProductQuantityInfo({ product }: { product: Product }) {
  const { t } = useTranslation();
  // Like Twig's `{% if product.sold_quantity or product.can_show_remained_quantity %}`:
  // a product that sold 0 has nothing to show either, and the `mb-5` box would be an empty gap.
  if (!((product.sold_quantity ?? 0) > 0) && !product.can_show_remained_quantity) {
    return null;
  }

  return (
    <div className="mb-5 inline-flex text-sm">
      {(product.sold_quantity ?? 0) > 0 && (
        <div className="px-4 only:px-0 !text-red-800">
          <i className="sicon-fire rtl:ml-1.5 ltr:mr-1.5"></i> {t('pages.products.sold')}{' '}
          {/* Salla ships `sold_times` in Laravel plural format; resolve it for the count. */}
          <span>{formatSallaPlural(t('pages.products.sold_times'), product.sold_quantity!)}</span>
        </div>
      )}
      {product.can_show_remained_quantity &&
        ((product.quantity ?? 0) > 0 ? (
          <div className="inline-flex items-center gap-2 px-4 only:px-1 font-medium text-green-700">
            {/* live "in stock" dot with pulsing waves */}
            <span className="relative flex h-2.5 w-2.5 shrink-0">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-500 opacity-75" />
              <span
                className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-500 opacity-40"
                style={{ animationDelay: '0.75s' }}
              />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-green-600" />
            </span>
            {t('blocks.product.in_stock')} ({product.quantity})
          </div>
        ) : (
          <div className="px-4 only:px-1 !text-red-800">
            <i className="sicon-box-bankers rtl:ml-1.5 ltr:mr-1.5"></i>
            {t('pages.products.remained')} <span>{product.quantity ?? 0}</span>
          </div>
        ))}
    </div>
  );
}

/** Units left at or under which the stock reads as limited. */
const LOW_STOCK = 10;

/** The redesign's sold count and low-stock warning, one line each. */
function SoldAndLeft({ product }: { product: Product }) {
  const { t } = useTranslation();
  const sold = product.sold_quantity ?? 0;
  const left = product.can_show_remained_quantity ? (product.quantity ?? 0) : 0;
  const low = left > 0 && left <= LOW_STOCK && !product.is_out_of_stock;
  if (!(sold > 0) && !low) return null;

  return (
    <div className="mb-2.5 space-y-1 text-sm" data-testid="pdp-sold">
      {sold > 0 && (
        <p className="text-gray-800">
          <i className="sicon-fire rtl:ml-1.5 ltr:mr-1.5" aria-hidden="true" />
          {t('pages.products.sold')}{' '}
          <span>{formatSallaPlural(t('pages.products.sold_times'), sold)}</span>
        </p>
      )}
      {low && (
        <p className="font-bold text-red-800" data-testid="pdp-low-stock">
          {t('pages.products.limited_quantity')} {left}
        </p>
      )}
    </div>
  );
}

function InStock({ product }: { product: Product }) {
  const { t } = useTranslation();
  if (product.is_out_of_stock || !product.is_available) return null;
  const left = product.can_show_remained_quantity ? (product.quantity ?? 0) : 0;

  return (
    <p className="mb-3 flex items-center gap-2 text-sm font-medium text-green-700" data-testid="pdp-in-stock">
      <span className="h-2.5 w-2.5 rounded-full bg-green-600 ring-4 ring-green-100" aria-hidden="true" />
      {t('blocks.product.in_stock')}
      {left > 0 && <span>({left})</span>}
    </p>
  );
}
