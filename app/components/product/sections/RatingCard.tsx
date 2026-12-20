import { useEffect, useState } from 'react';
import { SallaRatingStars } from '@salla.sa/twilight-components-react/rating-stars';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';
import { useTwilight } from '@salla.sa/twilight-theme-engine/providers';
import type { PdpSectionProps } from './types';

interface Summary {
  rating?: number;
  /** Share of reviews per number of stars, in percent. */
  reviews?: Record<string, number>;
  factors?: { name: string; rating: number }[];
  recommendation?: number;
}

type SallaApi = {
  onReady?: () => Promise<unknown>;
  api?: {
    request?: (path: string) => Promise<{ data?: Summary } | undefined>;
    withoutNotifier?: <T>(run: () => Promise<T>) => Promise<T>;
  };
};

/** The same summary `<salla-reviews-summary>` draws, to lay it out as the design does. */
function useRatingSummary(productId: number, enabled: boolean): Summary | undefined {
  const [loaded, setLoaded] = useState<{ id: number; data?: Summary }>();

  useEffect(() => {
    const salla = window.salla as unknown as SallaApi | undefined;
    if (!enabled || !salla?.api?.request) return;
    let alive = true;
    void Promise.resolve(salla.onReady?.())
      .then(() => {
        const request = () => salla.api!.request!(`rating/summary/${productId}`);
        return salla.api!.withoutNotifier ? salla.api!.withoutNotifier(request) : request();
      })
      .then((response) => {
        if (alive) setLoaded({ id: productId, data: response?.data });
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [productId, enabled]);

  return loaded?.id === productId ? loaded.data : undefined;
}

/**
 * The score beside the reviews. The breakdown and the recommendation show only when
 * the store's rating settings turn them on.
 */
export function RatingCard({ product }: { product: PdpSectionProps['product'] }) {
  const { t } = useTranslation();
  const { store } = useTwilight();
  const settings = store.settings?.rating as
    { show_rating_summary?: boolean; show_recommendation?: boolean } | undefined;
  const breakdown = Boolean(settings?.show_rating_summary);
  const summary = useRatingSummary(
    product.id,
    breakdown || Boolean(settings?.show_recommendation)
  );
  const factors = (breakdown && summary?.factors) || [];
  const write = () =>
    document.querySelector<HTMLTextAreaElement>('#pdp-reviews salla-comment-form textarea')?.focus();

  return (
    <aside className="pdp-rating-card" data-testid="pdp-rating-card">
      <b className="text-lg">{t('pages.products.overall_rating')}</b>
      <div className="pdp-rating-card__top">
        <span className="pdp-rating-card__score">
          {Number(summary?.rating ?? product.rating!.stars).toFixed(1)}
        </span>
        <SallaRatingStars value={product.rating!.stars} reviews={product.rating!.count} />
        {settings?.show_recommendation && summary?.recommendation ? (
          <span>
            <b>{summary.recommendation}%</b> {t('pages.products.recommended')}
          </span>
        ) : null}
      </div>

      {breakdown && summary?.reviews && (
        <ul className="pdp-rating-card__bars" data-testid="pdp-rating-bars">
          {[5, 4, 3, 2, 1].map((stars) => {
            const percent = Number(summary.reviews![stars] ?? 0);
            return (
              <li key={stars} data-stars={stars}>
                <span>{stars} ★</span>
                <span className="pdp-rating-card__track">
                  <i style={{ width: `${percent}%` }} />
                </span>
                <span>{percent}%</span>
              </li>
            );
          })}
        </ul>
      )}

      {factors.length > 0 && (
        <dl className="pdp-rating-card__factors" data-testid="pdp-rating-factors">
          {factors.map((factor) => (
            <div key={factor.name}>
              <dt>{factor.name}</dt>
              <dd>
                <b>{Number(factor.rating).toFixed(1)}</b>
                <i className="sicon-star2" aria-hidden="true" />
              </dd>
            </div>
          ))}
        </dl>
      )}

      <button type="button" className="pdp-rating-card__write" onClick={write}>
        {t('pages.products.write_review')}
      </button>
    </aside>
  );
}
