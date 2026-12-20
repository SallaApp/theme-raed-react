import { ProductGallery } from '../ProductGallery';
import type { PdpSectionProps } from './types';

/** The product's images and videos. */
export function GallerySection({ product }: PdpSectionProps) {
  return <ProductGallery product={product} redesign />;
}
