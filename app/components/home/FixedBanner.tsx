import { memo } from 'react';
import { Link, Image } from '@salla.sa/twilight-theme-engine/common';

/**
 * `fixed-banner` home block, forked from the engine's `FixedBanner` (see `FORKS.md`).
 * It differs in two ways: the desktop and mobile images are CDN-resized `srcset`s rather
 * than the merchant's original files, and it reads `data.priority`, which is what the home
 * renderer passes, so a banner near the top is loaded eagerly.
 */
export interface FixedBannerProps {
  data: {
    image?: {
      url?: string;
      alt?: string;
      small_url?: string;
    };
    url?: string;
    title?: string;
    position?: number;
    priority?: boolean;
    [key: string]: unknown;
  };
}

const SRCSET_WIDTHS = [480, 768, 1200, 1920, 2560] as const;
const SIZES = '(min-width: 1308px) 1260px, calc(100vw - 2rem)';

export const FixedBanner = memo(function FixedBanner({ data }: FixedBannerProps) {
  const image = data.image?.url;

  if (!image) return null;

  const altText = data.image?.alt?.trim() ? data.image.alt : data.title || 'fixed banner';

  return (
    <div className="container">
      <Link
        to={data.url || '#'}
        className="banner banner--fixed overflow-hidden"
        aria-label={`Banner ${altText}`}
      >
        {/* The banner's real shape is unknown: 1200x300 is only the placeholder. Its CDN
            URLs carry a width alone (`fit=scale-down`), so it is never cropped. */}
        <Image
          src={image}
          alt={altText}
          width={1200}
          height={300}
          sizes={SIZES}
          srcSetWidths={SRCSET_WIDTHS}
          mobileSrc={data.image?.small_url}
          mobileBreakpoint={767}
          priority={data.priority === true}
          objectFit="contain"
          // Inline, to win over the `object-cover` of `.banner--fixed img`.
          style={{ maxWidth: '100%', objectFit: 'contain' }}
        />
      </Link>
    </div>
  );
});
