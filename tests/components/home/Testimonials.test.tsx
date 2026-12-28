import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render as rtlRender, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactElement, ReactNode } from 'react';
import { Testimonials } from '../../../app/components/home/Testimonials';

vi.mock('../../../app/components/common', async () => ({
  TestimonialsCarousel: (await vi.importActual<typeof import('../../../app/components/common/TestimonialsCarousel')>(
    '../../../app/components/common/TestimonialsCarousel'
  )).TestimonialsCarousel,
  TestimonialsSkeleton: (await vi.importActual<typeof import('../../../app/components/common/TestimonialsSkeleton')>(
    '../../../app/components/common/TestimonialsSkeleton'
  )).TestimonialsSkeleton,
}));

vi.mock('@salla.sa/twilight-components-react', () => ({
  Pulse: ({ className }: { className?: string }) => <span className={className} />,
}));

vi.mock('@salla.sa/twilight-theme-engine/i18n', () => ({
  useTranslation: () => ({ t: (_k: string, fb?: string) => fb ?? _k }),
}));

vi.mock('@salla.sa/twilight-theme-engine/hooks/useStore', () => ({
  useStore: () => ({ name: 'Store', url: 'https://store.test' }),
}));

vi.mock('@salla.sa/twilight-theme-engine/common', () => ({
  Link: ({ to, children, className }: { to: string; children: ReactNode; className?: string }) => (
    <a href={to} className={className}>
      {children}
    </a>
  ),
}));

const reviews = [
  { name: 'ندى', avatar: 'a.jpg', content: '<p>عسل ممتاز</p>', stars: 5 },
  { name: 'خالد', content: 'سريع', stars: '4' },
];

let request: ReturnType<typeof vi.fn>;

// `useQuery` needs a QueryClient; a fresh one per render so no test sees another's cache.
function render(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  const view = rtlRender(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
  return {
    ...view,
    rerender: (next: ReactElement) =>
      view.rerender(<QueryClientProvider client={client}>{next}</QueryClientProvider>),
  };
}

beforeEach(() => {
  Element.prototype.scrollBy = vi.fn();
  request = vi.fn().mockResolvedValue({ data: reviews });
  (window as unknown as { salla: unknown }).salla = {
    onReady: () => Promise.resolve(),
    api: { request },
  };
});

afterEach(() => {
  delete (window as unknown as { salla?: unknown }).salla;
});

describe('Testimonials (testimonial home block)', () => {
  it('asks for the reviews the block is set to show', async () => {
    render(<Testimonials data={{ limit: '15', type: 'all', sort: 'random', hide_customer_info: true }} />);
    await waitFor(() => expect(request).toHaveBeenCalled());
    expect(request).toHaveBeenCalledWith(
      'reviews',
      { params: { limit: 15, sort: 'random', type: 'all', hide_customer_info: 1 } },
      'get'
    );
  });

  it('renders the reviews as cards, with their text and no markup, and their JSON-LD', async () => {
    const { container } = render(<Testimonials data={{}} />);
    await waitFor(() => expect(container.querySelectorAll('.testimonial-card')).toHaveLength(2));
    expect(container.querySelector('.testimonial-card__text')?.innerHTML).toBe('عسل ممتاز');
    expect(container.textContent).toContain('Customer reviews');
    const schema = JSON.parse(container.querySelector('script[type="application/ld+json"]')!.textContent!);
    expect(schema.review).toHaveLength(2);
  });

  it('holds its place with its title and empty cards until the reviews arrive', async () => {
    let answer!: (value: unknown) => void;
    request.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    const { container } = render(<Testimonials data={{ title: 'آراء العملاء' }} />);
    const loading = container.querySelector('[aria-busy="true"]');
    expect(loading?.textContent).toBe('آراء العملاء');
    expect(loading?.querySelectorAll('.testimonial-card')).toHaveLength(3);
    expect(container.querySelector('script')).toBeNull();

    await waitFor(() => expect(request).toHaveBeenCalled());
    answer({ data: reviews });
    await waitFor(() => expect(container.querySelectorAll('figure.testimonial-card')).toHaveLength(2));
    expect(container.querySelector('[aria-busy]')).toBeNull();
  });

  it('renders nothing when the store has no reviews', async () => {
    request.mockResolvedValue({ data: [] });
    const { container } = render(<Testimonials data={{}} />);
    await waitFor(() => expect(container.firstChild).toBeNull());
    expect(request).toHaveBeenCalled();
  });

  it('renders nothing when the request fails', async () => {
    request.mockRejectedValue(new Error('offline'));
    const { container } = render(<Testimonials data={{}} />);
    await waitFor(() => expect(container.firstChild).toBeNull());
    expect(request).toHaveBeenCalled();
  });

  it('drops the reviews of the old settings when the block settings change', async () => {
    const { container, rerender } = render(<Testimonials data={{ limit: 10 }} />);
    await waitFor(() => expect(container.querySelectorAll('.testimonial-card')).toHaveLength(2));

    request.mockReturnValue(new Promise(() => {})); // the new settings never answer
    rerender(<Testimonials data={{ limit: 3 }} />);
    await waitFor(() => expect(container.querySelector('figure.testimonial-card')).toBeNull());
  });

  it('asks once for two blocks with the same settings', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { container } = rtlRender(
      <QueryClientProvider client={client}>
        <Testimonials data={{}} />
        <Testimonials data={{}} />
      </QueryClientProvider>
    );
    await waitFor(() => expect(container.querySelectorAll('.testimonial-card')).toHaveLength(4));
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('links to the testimonials page only when the block has a display-all URL', async () => {
    const withLink = render(<Testimonials data={{ display_all_url: 'https://salla.sa/testimonials' }} />);
    await waitFor(() => expect(withLink.container.querySelector('.s-block__display-all')).toBeTruthy());
    expect(withLink.container.querySelector('.s-block__display-all')?.getAttribute('href')).toBe('/testimonials');
    withLink.unmount();

    const without = render(<Testimonials data={{}} />);
    await waitFor(() => expect(without.container.querySelector('figure.testimonial-card')).toBeTruthy());
    expect(without.container.querySelector('.s-block__display-all')).toBeNull();
  });
});
