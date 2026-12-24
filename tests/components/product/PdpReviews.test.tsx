import { describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { ReviewsSection } from '../../../app/components/product/sections/ReviewsSection';

vi.mock('@salla.sa/twilight-components-react/comments', () => ({
  SallaComments: () => <div data-testid="comments" />,
}));
vi.mock('@salla.sa/twilight-theme-engine/common', () => ({
  RenderWhenVisible: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock('@salla.sa/twilight-theme-engine/hooks/useComments', () => ({
  useComments: () => ({ commentsKey: 'k' }),
}));
vi.mock('@salla.sa/twilight-theme-engine/providers', () => ({
  useTwilight: () => ({ store: { settings: { rating: { show_on_product: true } } } }),
}));
vi.mock('@salla.sa/twilight-theme-engine/product', () => ({
  ProductRatingCard: () => <aside data-testid="pdp-rating-card" />,
}));
vi.mock('../../../app/components/product/sections/RelatedSection', () => ({
  BELOW_FOLD_ROOT_MARGIN: '0px',
}));

const view = (rating: unknown) =>
  render(<ReviewsSection product={{ id: 7, rating } as never} />);

describe('ReviewsSection', () => {
  it('puts the score card beside the reviews of a rated product', () => {
    const { getByTestId } = view({ stars: 4, count: 6 });
    expect(getByTestId('pdp-rating-card')).toBeTruthy();
    expect(getByTestId('comments')).toBeTruthy();
  });

  it('shows the reviews alone when nobody rated the product', () => {
    const { queryByTestId } = view({ stars: 0, count: 0 });
    expect(queryByTestId('pdp-rating-card')).toBeNull();
    expect(queryByTestId('comments')).toBeTruthy();
  });
});
