import { describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { ReviewsSection } from '../../../app/components/product/sections/ReviewsSection';

const settings = vi.hoisted(() => ({
  show_on_product: true,
  show_rating_summary: false,
  show_recommendation: false,
}));

vi.mock('@salla.sa/twilight-components-react/comments', () => ({
  SallaComments: () => <div data-testid="comments" />,
}));
vi.mock('@salla.sa/twilight-components-react/rating-stars', () => ({
  SallaRatingStars: () => null,
}));
vi.mock('@salla.sa/twilight-theme-engine/common', () => ({
  RenderWhenVisible: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock('@salla.sa/twilight-theme-engine/i18n', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock('@salla.sa/twilight-theme-engine/hooks/useComments', () => ({
  useComments: () => ({ commentsKey: 'k' }),
}));
vi.mock('@salla.sa/twilight-theme-engine/providers', () => ({
  useTwilight: () => ({ store: { settings: { rating: settings } } }),
}));
vi.mock('../../../app/components/common', () => ({ BlockHookSlot: () => null }));
vi.mock('../../../app/components/product/sections/RelatedSection', () => ({
  BELOW_FOLD_ROOT_MARGIN: '0px',
}));

const view = (rating: unknown) =>
  render(<ReviewsSection {...({ product: { id: 7, rating }, scope: {} } as never)} />);

describe('ReviewsSection', () => {
  it('puts the score card beside the reviews of a rated product', () => {
    const { getByTestId } = view({ stars: 4, count: 6 });
    expect(getByTestId('pdp-rating-card').textContent).toContain('4.0');
    expect(getByTestId('comments')).toBeTruthy();
  });

  it('shows the reviews alone when nobody rated the product', () => {
    const { queryByTestId } = view({ stars: 0, count: 0 });
    expect(queryByTestId('pdp-rating-card')).toBeNull();
    expect(queryByTestId('comments')).toBeTruthy();
  });

  it('draws the bars and factors only when the store shows the rating summary', async () => {
    const request = vi.fn().mockResolvedValue({
      data: { reviews: { 5: 70, 3: 30 }, factors: [{ name: 'Fit', rating: 4 }] },
    });
    vi.stubGlobal('salla', { api: { request } });

    expect(view({ stars: 4, count: 6 }).queryByTestId('pdp-rating-bars')).toBeNull();
    expect(request).not.toHaveBeenCalled();

    settings.show_rating_summary = true;
    const { findByTestId } = view({ stars: 4, count: 6 });
    expect((await findByTestId('pdp-rating-bars')).textContent).toContain('70%');
    expect((await findByTestId('pdp-rating-factors')).textContent).toContain('Fit4.0');
    expect(request).toHaveBeenCalledWith('rating/summary/7');
    settings.show_rating_summary = false;
    vi.unstubAllGlobals();
  });
});
