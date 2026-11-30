import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  SallaWishlistSimilarProducts,
  SallaWishlistSimilarToggle,
} from '../../../app/components/wishlist/SimilarProducts';

describe('wishlist similar products tags', () => {
  it('renders the toggle and the panel with the product id', () => {
    const { container } = render(
      <>
        <SallaWishlistSimilarToggle product-id="7" product-name="Shirt" />
        <SallaWishlistSimilarProducts product-id="7" />
      </>
    );
    const toggle = container.querySelector('salla-wishlist-similar-toggle');
    expect(toggle?.getAttribute('product-id')).toBe('7');
    expect(toggle?.getAttribute('product-name')).toBe('Shirt');
    expect(container.querySelector('salla-wishlist-similar-products')?.getAttribute('product-id')).toBe('7');
  });
});
