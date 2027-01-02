import { useLayoutEffect, type CSSProperties } from 'react';
import { useTwilight } from '@salla.sa/twilight-theme-engine/providers';
import { ProductPendingPreview } from '@salla.sa/twilight-theme-engine/skeleton';
import { sliderObjectFit } from './ProductGallery';

/**
 * The product route's loading screen: the engine's preview of the tapped card, placed
 * where the loaded page puts the same things, so nothing moves when the page replaces it.
 * The matching boxes are in `04-components/product.scss` (`.product-pending`).
 */
export function ProductPending() {
  const { theme } = useTwilight();

  // The router scrolls up only once the loaded page renders, so this screen opened at the
  // previous page's scroll position, with the image cut off, then jumped. The router saved
  // that position before loading, so going back still returns to it.
  useLayoutEffect(() => {
    if (!window.location.hash) window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, []);

  const noTrail = theme?.settings?.product_show_breadcrumbs === false;
  return (
    <div
      className={`product-pending${noTrail ? ' product-pending--no-trail' : ''}`}
      style={
        {
          '--product-image-fit': sliderObjectFit(theme?.settings?.slider_background_size),
        } as CSSProperties
      }
    >
      <ProductPendingPreview />
    </div>
  );
}
