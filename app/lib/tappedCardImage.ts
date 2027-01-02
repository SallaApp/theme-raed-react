/**
 * The photo on the last tapped product card, as the browser drew it. The card loads a resized
 * CDN copy, so the product's own image address is another file: using that one on the page that
 * opens leaves a grey box until it downloads.
 */
let tapped: { id: string; url: string } | undefined;

export function rememberCardImage(productId: string | number, card: Element): void {
  const image = card.querySelector<HTMLImageElement>('.s-product-card-image img');
  const url = image?.complete && image.naturalWidth > 0 ? image.currentSrc || image.src : '';
  tapped = url ? { id: String(productId), url } : undefined;
}

/** Undefined unless the shopper came from this product's card. */
export function tappedCardImage(productId: string | number | undefined): string | undefined {
  return productId != null && tapped?.id === String(productId) ? tapped.url : undefined;
}
