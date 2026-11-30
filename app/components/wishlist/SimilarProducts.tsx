import { createElement, type ReactNode } from 'react';

/**
 * Raw tags for `salla-wishlist-similar-toggle` / `salla-wishlist-similar-products`: the theme
 * places both itself (React themes never get the SDK's auto-insertion). Swap for the
 * `@salla.sa/twilight-components-react` wrappers once a release that ships them is installed.
 */
interface Props {
  'product-id': string;
  'product-name'?: string;
  children?: ReactNode;
}

export const SallaWishlistSimilarToggle = (props: Props) =>
  createElement('salla-wishlist-similar-toggle', props);

export const SallaWishlistSimilarProducts = (props: Props) =>
  createElement('salla-wishlist-similar-products', props);
