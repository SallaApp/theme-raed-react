/**
 * @vitest-environment node
 */
import { describe, it, expect, vi } from 'vitest';

// RI-27485: these public pages used the engine's `withHead`, which appends the store's full
// SEO title to the page title (`المدونة - <long SEO title> - STORE`). They must go through
// `withThemeHead`, which suffixes the store name only.
// The engine's skeleton module needs the real package, not the setup stub.
vi.mock('@salla.sa/twilight-components-react', async (importOriginal) => importOriginal());
vi.mock('@tanstack/react-router', () => ({
  createFileRoute: () => (options: unknown) => options,
}));
vi.mock('@salla.sa/twilight-theme-engine/tanstack', () => ({
  withHead: () => ({ themed: false }),
}));
vi.mock('../../app/lib/seoHead', () => ({
  withThemeHead: () => ({ themed: true }),
}));

const ROUTES = [
  'blog',
  'blog_.$slug.a-$id',
  'blog_.$slug.c-$id',
  'blog_.$slug.tag-$id',
  'blog_.author.$id',
  'brands',
  'testimonials',
  'loyalty',
  'loyalty_points',
];

describe('public route titles', () => {
  it.each(ROUTES)('%s suffixes the store name, not the store SEO title', async (name) => {
    const { Route } = (await import(`../../app/routes/${name}.tsx`)) as {
      Route: { head: { themed: boolean } };
    };

    expect(Route.head).toEqual({ themed: true });
  });
});
