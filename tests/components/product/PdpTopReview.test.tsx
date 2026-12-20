import { describe, expect, it, vi, afterEach } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import { TopReview } from '../../../app/components/product/sections/TopReview';

vi.mock('@salla.sa/twilight-theme-engine/i18n', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock('@salla.sa/twilight-theme-engine/providers', () => ({
  useTwilight: () => ({ store: { settings: { rating: { show_on_product: true } } } }),
}));

const draw = (rating: unknown) =>
  render(<TopReview product={{ id: 7, rating } as never} />);

afterEach(() => vi.unstubAllGlobals());

describe('TopReview', () => {
  it('quotes a good written review', async () => {
    const request = vi.fn().mockResolvedValue({ data: [{ content: 'Lasts all day', stars: 5, name: 'Noura' }] });
    vi.stubGlobal('salla', { api: { request } });
    const { findByTestId } = draw({ count: 3, stars: 4.5 });
    expect((await findByTestId('pdp-top-review')).textContent).toContain('«Lasts all day»');
  });

  it('quotes nothing for a poor one', async () => {
    const request = vi.fn().mockResolvedValue({ data: [{ content: 'Meh', stars: 2 }] });
    vi.stubGlobal('salla', { api: { request } });
    const { container } = draw({ count: 1, stars: 2 });
    await waitFor(() => expect(request).toHaveBeenCalled());
    expect(container.innerHTML).toBe('');
  });

  it('asks for nothing when the product has no ratings', () => {
    const request = vi.fn();
    vi.stubGlobal('salla', { api: { request } });
    draw({ count: 0, stars: 0 });
    expect(request).not.toHaveBeenCalled();
  });
});
