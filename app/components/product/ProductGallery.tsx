import {
  type ComponentRef,
  type RefObject,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { SallaSlider } from '@salla.sa/twilight-components-react/slider';
import { SallaSocialShare } from '@salla.sa/twilight-components-react/social-share';
import { useTwilight } from '@salla.sa/twilight-theme-engine/providers';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';
import { useWishlist } from '@salla.sa/twilight-theme-engine/hooks/useWishlist';
import { Image } from '@salla.sa/twilight-theme-engine/common';
import { getProductPreview } from '@salla.sa/twilight-theme-engine/api/product';
import { tappedCardImage } from '../../lib/tappedCardImage';
import { isNativeApp } from '@salla.sa/twilight-theme-engine/native-app';
import type { Product, ProductImage } from '@salla.sa/twilight-theme-engine/types';
import { ArrowRightIcon } from '../icons';
import { useHydrated } from '../../hooks/useHydrated';
import { useMobileViewport } from '../../hooks/useMobileViewport';
import { ProductMetadata } from './ProductMetadata';

// `<Image>` only builds the resized `/cdn-cgi/image/` URL when it gets a width, and only
// reserves the box before load when it gets both. The slides are square. A `srcset` lets a
// phone take 480-800px and a desktop up to 1600px, so the CDN copy is never softer than the
// original on a wide screen (RI-27485: raw JPGs, no dimensions, layout shift).
const GALLERY_IMAGE_SIZE = 800;
const GALLERY_SRCSET_WIDTHS = [480, 800, 1200, 1600] as const;
const GALLERY_SIZES = '(min-width: 1024px) 50vw, 100vw';
const GALLERY_IMAGE_PROPS = {
  width: GALLERY_IMAGE_SIZE,
  height: GALLERY_IMAGE_SIZE,
  srcSetWidths: GALLERY_SRCSET_WIDTHS,
  sizes: GALLERY_SIZES,
} as const;
const THUMB_IMAGE_SIZE = 160;

export interface ProductGalleryProps {
  product: Product;
}

type GalleryMedia = { url: string; type: 'image' | 'video' | '3d-image' };
// The engine's `SallaMobile` type lists `openGallery` only from twilight-platform #439.
type NativeGalleryBridge = {
  openGallery?: (images: ProductImage[], selected?: ProductImage) => boolean;
};

/**
 * The engine's own `mobile::gallery.open` payload from before `salla.mobile.openGallery`: a video's
 * link and a 3D model's file go in `url`, with no ids. Sent when the SDK has no `openGallery`
 * (Twilight before 2.14.569) or declines inside the app, so those stores keep the gallery they had.
 */
function legacyGalleryMedia(images: ProductImage[]): GalleryMedia[] {
  return images.flatMap<GalleryMedia>((image) => {
    if (image.three_d_image_url) return [{ url: image.three_d_image_url, type: '3d-image' }];
    if (image.video_url) return [{ url: image.video_url, type: 'video' }];
    return image.url ? [{ url: image.url, type: 'image' }] : [];
  });
}

const OBJECT_FITS = ['contain', 'cover'] as const;
type ObjectFit = (typeof OBJECT_FITS)[number];

/**
 * Read the `slider_background_size` dropdown setting (string, or `[{value}]`). A store
 * that never saved it gets `contain`, the default `twilight.json` declares.
 */
export function sliderObjectFit(raw: unknown): ObjectFit {
  const first = Array.isArray(raw) ? raw[0] : raw;
  const value =
    typeof first === 'string' ? first : (first as { value?: string } | undefined)?.value;
  return (OBJECT_FITS as readonly string[]).includes(value ?? '')
    ? (value as ObjectFit)
    : 'contain';
}

/**
 * Theme fork of the engine `ProductGallery`.
 *
 * Differs from upstream in four ways:
 *  - the thumbnails slider runs `slidesPerView: 'auto'` (`thumbsConfig`). The
 *    theme sizes thumbs to a fixed 80px in `slider.scss`; with the engine
 *    default (`slidesPerView: 4`) Swiper lays the track out for quarter-width
 *    slides, so a product with few images left a long, mostly empty track.
 *    `'auto'` makes Swiper measure the real CSS width instead.
 *  - `<SallaMetadata>` (specs table) renders here, below the slider, instead of
 *    in the buy-box column — so the column drops its `md:sticky` when a product
 *    has metadata.
 *  - the Salla app's gallery opens through `salla.mobile.openGallery` on the
 *    tapped item, as the engine does from twilight-platform #439 (not in an
 *    engine release yet).
 *  - the `slider_background_size` setting reaches `<Image>` as `objectFit`. Upstream
 *    puts `object-${fit}` in `className`, but `<Image>` appends its own
 *    `object-cover` default after it, and `.object-cover` comes later in the CSS,
 *    so `contain` (the declared default) never applied and photos were cropped.
 *
 * Upgrade notes: `FORKS.md`.
 */
export function ProductGallery({ product }: ProductGalleryProps) {
  const { t } = useTranslation();
  const wishlist = useWishlist();
  const { theme } = useTwilight();
  const sliderId = `details-slider-${product.id}`;
  const sliderRef = useRef<ComponentRef<typeof SallaSlider>>(null);
  const objectFit = sliderObjectFit(theme.settings.slider_background_size);
  const hydrated = useHydrated();
  const isMobile = useMobileViewport();
  // `onAfterInit` fires once Swiper actually finishes laying the slider out —
  // later than `hydrated` (which only means React has mounted; the slider web
  // component upgrades and initializes on its own, separate timeline).
  const [sliderReady, setSliderReady] = useState(false);

  // Twig Raed's fsLightbox; it reads `window` on import, so it loads once the slides are laid out.
  useEffect(() => {
    if (!sliderReady) return;
    let active = true;
    import('fslightbox')
      .then(() => active && window.refreshFsLightbox?.())
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [sliderReady, product.id]);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      const el = sliderRef.current;
      if (!el?.parentElement) return;
      const { parentElement, nextSibling } = el;
      parentElement.removeChild(el);
      parentElement.insertBefore(el, nextSibling);
    });
    return () => cancelAnimationFrame(raf);
  }, [sliderId]);

  // The product-details API only returns `image` (singular).
  // Fall back so the main image always renders even without the full gallery array.
  const images: ProductImage[] =
    product.images && product.images.length > 0
      ? product.images
      : product.image?.url
        ? [product.image]
        : [];

  const { posterUrl, hidePoster } = useSliderPoster(images[0], sliderRef);
  // Coming from a product card, its photo is already downloaded: behind the poster, it keeps
  // the image on screen while the gallery's own size loads. Not through hydration, where the
  // server's HTML has the poster alone.
  const [cardImage] = useState(() =>
    hydrated
      ? (tappedCardImage(product.id) ?? getProductPreview(String(product.id))?.image?.url)
      : undefined
  );

  const hasManyImages = images.length > 1;
  const openNativeGallery = (selected: ProductImage) => {
    if (!isNativeApp()) return false;
    const mobile = window.salla?.mobile as
      | (NonNullable<typeof window.salla>['mobile'] & NativeGalleryBridge)
      | undefined;
    if (mobile?.openGallery?.(images, selected)) return true;
    window.salla?.event.dispatch('mobile::gallery.open', { images: legacyGalleryMedia(images) });
    return true;
  };

  return (
    // Sticky only when there's nothing under the slider; with `<SallaMetadata>`
    // below it the column is tall, so let it scroll with the page instead.
    // `top-24` clears the sticky header once stuck — `md:` scoped to match
    // `md:sticky`. Unscoped, `relative` (below) made `top` apply on mobile
    // too, visually shifting the whole gallery down 96px while the content
    // after it (ProductDetails' title / tags) still flowed right where the
    // gallery would have sat unshifted — the two rendered on top of each other.
    <div className={galleryClassName(product, images[0])}>
      {/* Mobile: a floating bar over the top of the image — back on one side,
          wishlist + share on the other. Hidden until hydrated, then slides
          down into place instead of popping in wherever the page happens to
          be mid-load. Styling: `04-components/product.scss`. */}
      <div className={`product-gallery__bar md:hidden${hydrated ? ' is-visible' : ''}`}>
        <button
          type="button"
          className="product-gallery__bar-btn"
          onClick={() => {
            if (window.history.length > 1) window.history.back();
            else window.location.assign('/');
          }}
          aria-label={t('blocks.header.back', 'Back')}
        >
          <ArrowRightIcon aria-hidden="true" />
        </button>
        {/* Waits for the slider itself (`sliderReady`, not just `hydrated`) so
            it doesn't slide in while the images underneath are still loading. */}
        <div className={`product-gallery__bar-actions${sliderReady ? ' is-visible' : ''}`}>
          <button
            type="button"
            className={`product-gallery__bar-btn btn--wishlist ${wishlist.has(Number(product.id)) ? 'is-added' : 'not-added'}`}
            data-id={product.id}
            onClick={() => window.salla?.wishlist?.toggle?.(product.id)}
            aria-label={t('pages.products.add_to_wishlist', 'Add to wishlist')}
            aria-pressed={wishlist.has(Number(product.id))}
          >
            <i className="sicon-heart" aria-hidden="true" />
          </button>
          <SallaSocialShare
            className="product-gallery__bar-btn"
            aria-label={t('blocks.header.share', 'Share')}
          />
        </div>
      </div>

      <SallaSlider
        ref={sliderRef}
        id={sliderId}
        className="details-slider rounded image-slider"
        type="thumbs"
        pagination
        loop={false}
        autoHeight
        listenToThumbnailsOption
        showThumbsControls={false}
        sliderConfig={{ watchOverflow: true, autoHeight: true }}
        thumbsConfig={{ slidesPerView: 'auto', spaceBetween: 8 }}
        onAfterInit={() => {
          setSliderReady(true);
          hidePoster();
        }}
      >
        {product.promotion_title && (
          <div className="promotion-title">{product.promotion_title}</div>
        )}

        {product.calories && (
          <div className="absolute z-[2] top-4 rtl:left-4 ltr:right-4 bg-white shadow-sm flex flex-col justify-center items-center rounded-full w-20 h-20 md:w-24 md:h-24">
            <span className="text-red-500 text-xl leading-none font-bold">{product.calories}</span>
            <span className="text-xs text-gray-500">
              {t('pages.products.calories', 'Calories')}
            </span>
          </div>
        )}

        <div slot="items">
          {images.map((image, index) => (
            <ImageSlide
              key={image.id ?? image.three_d_image_url ?? image.video_url ?? image.url}
              image={image}
              product={product}
              index={index}
              objectFit={objectFit}
              onNativeOpen={openNativeGallery}
            />
          ))}
        </div>

        {hasManyImages && (
          // `hidden md:block` on the slot itself (not just the `.s-slider-thumbs`
          // wrapper Stencil renders after hydration, `04-components/slider.scss`)
          // — before hydration this content is still plain unstyled light-DOM
          // children of `salla-slider`, so it was briefly visible on mobile
          // until Stencil moved/wrapped it and the vendor-class rule could apply.
          <div slot="thumbs" className="hidden md:block">
            {images.map((image, index) => (
              <ThumbSlide
                key={image.id ?? image.three_d_image_url ?? image.video_url ?? image.url}
                image={image}
                index={index}
              />
            ))}
          </div>
        )}
      </SallaSlider>

      {posterUrl && (
        <div
          className="product-gallery__poster"
          aria-hidden="true"
          style={
            cardImage
              ? {
                  backgroundImage: `url(${JSON.stringify(cardImage)})`,
                  backgroundSize: objectFit,
                }
              : undefined
          }
        >
          <Image
            src={posterUrl}
            alt=""
            className="h-full w-full"
            objectFit={objectFit}
            aspectRatio="1/1"
            {...GALLERY_IMAGE_PROPS}
            priority
            noWrapper
          />
        </div>
      )}

      {/* Product metadata / specs — on `md`+ it renders here, below the slider.
          On mobile it moves to the end of the description in `ProductDetails`.
          Both copies render until hydration completes (matches the pre-hydration
          CSS-hidden state exactly, so no SSR/first-paint mismatch) — once
          `hydrated`, only the copy the current viewport actually shows stays
          mounted, so a `has_metadata` product doesn't run two full
          `<SallaMetadata>` instances (each its own async spec fetch, its own
          MutationObserver, its own click listener) for the rest of the page's
          life on every load. */}
      {product.has_metadata && (!hydrated || !isMobile) && (
        <ProductMetadata className="mt-8 hidden md:block" />
      )}
    </div>
  );
}

function galleryClassName(product: Product, first: ProductImage | undefined): string {
  return [
    'product-gallery',
    first?.three_d_image_url && 'product-gallery--model',
    'sidebar relative md:top-24 w-full md:!w-2/4 rtl:ml-8 ltr:mr-8 pb-8 md:pb-16 overflow-hidden shrink-0',
    !product.has_metadata && 'md:sticky',
  ]
    .filter(Boolean)
    .join(' ');
}

/**
 * SSR copy of the first image over the slider until Swiper is up. SallaSlider renders only a
 * skeleton until hydration, so the main image (the LCP) used to be requested late.
 */
function useSliderPoster(
  first: ProductImage | undefined,
  sliderRef: RefObject<ComponentRef<typeof SallaSlider> | null>
) {
  const url = first?.three_d_image_url ? undefined : first?.url;
  const [shown, setShown] = useState(Boolean(url));
  const hidePoster = useCallback(() => {
    // Wait for the slide's own image, the file that takes over, so the swap never flashes.
    const image = sliderRef.current?.querySelector<HTMLImageElement>('.swiper-slide img');
    Promise.resolve(image?.decode?.())
      .catch(() => undefined)
      .then(() => setShown(false));
  }, [sliderRef]);
  return { posterUrl: shown ? url : undefined, hidePoster };
}

function ImageSlide({
  image,
  product,
  index,
  objectFit,
  onNativeOpen,
}: {
  image: ProductImage;
  product: Product;
  index: number;
  objectFit: 'cover' | 'contain';
  onNativeOpen: (image: ProductImage) => boolean;
}) {
  const [loaded, setLoaded] = useState(false);

  if (image.three_d_image_url) {
    return (
      // biome-ignore lint/a11y/noStaticElementInteractions: model-viewer is an interactive web component.
      <model-viewer
        style={{ minHeight: '500px' }}
        className="swiper-slide model-entry w-full h-full"
        loading="lazy"
        camera-controls
        touch-action="pan-y"
        auto-rotate
        poster={image.url || undefined}
        src={image.three_d_image_url}
        shadow-intensity="1"
        alt={image.alt}
        onClick={() => onNativeOpen(image)}
      ></model-viewer>
    );
  }

  return (
    <a
      data-fslightbox={`product_${product.id}`}
      data-img-id={image.id}
      data-slid-index={index}
      {...(image.video_url ? { 'data-video-src': image.video_url } : {})}
      data-caption={image.alt}
      data-infinite="false"
      data-type={image.video_type ?? (image.video_url ? 'youtube' : 'image')}
      href={image.video_url || image.url}
      // No `onClick` here: React overwrites the element's `onclick`, which is fsLightbox's
      // handler, each time a new `onClick` renders. Capture leaves it alone.
      onClickCapture={(event) => {
        // The href is only fsLightbox's source. Following it opens the bare file,
        // where the store's content protection doesn't run.
        event.preventDefault();
        // Stops short of fsLightbox's `onclick`, so the native app's gallery wins.
        if (onNativeOpen(image)) event.stopPropagation();
      }}
      // No aria-label: it would hide the merchant's per-photo alt ("Back", "Size
      // chart") behind the product name. The image's alt names the link.
      className={`swiper-slide magnify-wrapper homeslider__slide ${image.video_url ? 'video-entry' : ''}`}
    >
      <div className={`w-full ${loaded ? '' : 'aspect-square bg-gray-100 animate-pulse'}`}>
        <Image
          id={String(image.id)}
          src={image.url}
          alt={image.alt || product.name}
          className="h-full w-full"
          objectFit={objectFit}
          aspectRatio="1/1"
          {...GALLERY_IMAGE_PROPS}
          priority={index === 0}
          noWrapper
          onLoad={() => setLoaded(true)}
        />
      </div>
    </a>
  );
}

function ThumbSlide({ image, index }: { image: ProductImage; index: number }) {
  return (
    <div
      className={`slide--one-fourth ${image.video_url ? 'video-entry' : ''} ${image.three_d_image_url ? 'model-entry' : ''}`}
      data-caption={image.alt}
    >
      <Image
        src={image.url}
        alt={image.alt || ''}
        className="object-cover w-full h-full bg-gray-100 rounded overflow-hidden"
        title={image.alt}
        width={THUMB_IMAGE_SIZE}
        height={THUMB_IMAGE_SIZE}
        priority={index < 5}
        noWrapper
      />
    </div>
  );
}
