import { memo } from 'react';
import type { CSSProperties } from 'react';
import { Link, Image } from '@salla.sa/twilight-theme-engine/common';
import type { ImageSize } from '../../lib/imageSizes';

/**
 * `fixed-banner` home block, forked from the engine's `FixedBanner` (see `FORKS.md`).
 * It differs in three ways: the desktop and mobile images are CDN-resized `srcset`s rather
 * than the merchant's original files; it reads `data.priority`, which is what the home
 * renderer passes, so a banner near the top is loaded eagerly; and it holds the images' real
 * shape from the start when the home loader knows it (`lib/bannerSizes.ts`).
 */
export interface FixedBannerProps {
  data: {
    image?: {
      url?: string;
      alt?: string;
      small_url?: string;
      size?: ImageSize;
      small_size?: ImageSize;
    };
    url?: string;
    title?: string;
    position?: number;
    priority?: boolean;
    [key: string]: unknown;
  };
}

const SRCSET_WIDTHS = [480, 768, 1200, 1920, 2560] as const;
const WIDTH = 1200;
const SIZES = '(min-width: 1308px) 1260px, calc(100vw - 2rem)';

export const FixedBanner = memo(function FixedBanner({ data }: FixedBannerProps) {
  const image = data.image?.url;

  if (!image) return null;

  const size = data.image?.size;
  const phoneSize = data.image?.small_url ? data.image.small_size : size;

  const altText = data.image?.alt?.trim() ? data.image.alt : data.title || 'fixed banner';

  return (
    <div className="container">
      <Link
        to={data.url || '#'}
        className="banner banner--fixed overflow-hidden"
        aria-label={`Banner ${altText}`}
      >
        {/* Without a known size, 1200x300 is only the placeholder. The CDN URLs carry a width
            alone (`fit=scale-down`), so it is never cropped. On phones the shape comes from
            `--banner-phone-ratio` instead (home-blocks.scss): they may get another image. */}
        <Image
          src={image}
          alt={altText}
          width={WIDTH}
          height={size ? Math.round((WIDTH * size.height) / size.width) : 300}
          sizes={SIZES}
          srcSetWidths={SRCSET_WIDTHS}
          mobileSrc={data.image?.small_url}
          mobileBreakpoint={767}
          priority={data.priority === true}
          objectFit="contain"
          // Inline, to win over the `object-cover` of `.banner--fixed img`.
          style={
            {
              maxWidth: '100%',
              objectFit: 'contain',
              ...(phoneSize && { '--banner-phone-ratio': phoneSize.width / phoneSize.height }),
            } as CSSProperties
          }
        />
      </Link>
    </div>
  );
});
