import { useEffect, useState } from 'react';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';
import { useTwilight } from '@salla.sa/twilight-theme-engine/providers';
import type { Product } from '@salla.sa/twilight-theme-engine/types';

interface Review {
  content?: string;
  stars?: number;
  rating?: number;
  name?: string;
}

type SallaApi = {
  onReady?: () => Promise<unknown>;
  api?: {
    withoutNotifier?: <T>(run: () => Promise<T>) => Promise<T>;
    request: (url: string, data: unknown, method: string) => Promise<{ data?: unknown }>;
  };
};

/** The product's best written review, quoted under the buy buttons. */
export function TopReview({ product }: { product: Product }) {
  const { t } = useTranslation();
  const { store } = useTwilight();
  const enabled = Boolean(store?.settings?.rating?.show_on_product && product.rating?.count);
  const [loaded, setLoaded] = useState<{ id: number; review?: Review }>();

  useEffect(() => {
    const salla = window.salla as unknown as SallaApi | undefined;
    if (!enabled || !salla?.api) return;
    let alive = true;
    const params = {
      limit: 1,
      source: 'products',
      items: [product.id],
      sort: 'top_rating',
      type: 'products',
    };
    void Promise.resolve(salla.onReady?.())
      .then(() => {
        const request = () => salla.api!.request('reviews', { params }, 'get');
        return salla.api!.withoutNotifier ? salla.api!.withoutNotifier(request) : request();
      })
      .then((response) => {
        const reviews = response?.data;
        if (alive && Array.isArray(reviews)) {
          setLoaded({ id: product.id, review: reviews[0] as Review });
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [product.id, enabled]);

  const review = loaded?.id === product.id ? loaded.review : undefined;
  const stars = Math.round(Number(review?.stars ?? review?.rating ?? 0));
  // Only a good review with words to quote.
  if (!review?.content || stars < 4) return null;

  return (
    <a href="#pdp-reviews" className="pdp-quote" data-testid="pdp-top-review">
      <span className="text-yellow-500" aria-label={`${stars}/5`}>
        {'★'.repeat(Math.min(stars, 5))}
      </span>
      <span className="block text-sm text-gray-800">«{review.content}»</span>
      <small className="block text-xs text-gray-500">
        {review.name ? `${review.name} · ` : ''}
        {t('pages.products.all_reviews')}
      </small>
    </a>
  );
}
