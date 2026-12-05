import type { TestimonialItem } from '../components/common/TestimonialsCarousel';

/** One row of the SDK `reviews` endpoint (what `<salla-reviews>` renders). */
export interface StoreReview {
  name?: string;
  avatar?: string;
  /** HTML: `<salla-reviews>` sets it through `innerHTML`. */
  content?: string;
  stars?: number | string;
}

/** Elements that start a new line, so their text must not run into the text around them. */
const BLOCK_BREAKS = 'br, p, div, li, ul, ol, blockquote, h1, h2, h3, h4, h5, h6';

/**
 * The review's HTML as plain text, so it reaches the card as text, never markup.
 * Block and line breaks become spaces, or `<p>a</p><p>b</p>` would read `ab`.
 */
export function htmlToText(html: string): string {
  const body = new DOMParser().parseFromString(html, 'text/html').body;
  body.querySelectorAll(BLOCK_BREAKS).forEach((el) => {
    el.before(' ');
    el.after(' ');
  });
  return body.textContent?.replace(/\s+/g, ' ').trim() ?? '';
}

/**
 * The `Store` review JSON-LD `<salla-reviews>` added to the page
 * (twilight-components `Helper.generateReviewSchema`), minus its hard-coded
 * address. `<` is escaped so review text can't close the script tag.
 */
export function reviewSchema(items: TestimonialItem[], store: { name?: string; url?: string }) {
  const rated = items.filter((item) => (item.stars ?? 0) > 0);
  const schema = {
    '@context': 'https://schema.org/',
    '@type': 'Store',
    name: store.name,
    url: store.url,
    review: items.map((item) => ({
      '@type': 'Review',
      author: { '@type': 'Person', name: item.name },
      reviewBody: item.text,
      ...(item.stars
        ? {
            reviewRating: {
              '@type': 'Rating',
              bestRating: '5',
              ratingValue: item.stars,
              worstRating: '1',
            },
          }
        : {}),
    })),
    ...(rated.length
      ? {
          aggregateRating: {
            '@type': 'AggregateRating',
            ratingValue: rated.reduce((sum, item) => sum + (item.stars ?? 0), 0) / rated.length,
            reviewCount: rated.length,
          },
        }
      : {}),
  };
  return JSON.stringify(schema).replace(/</g, '\\u003c');
}

export function toTestimonialItem(review: StoreReview): TestimonialItem {
  return {
    name: review.name,
    avatar: review.avatar,
    text: review.content ? htmlToText(review.content) : '',
    stars: Number(review.stars ?? 0),
  };
}

