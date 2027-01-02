/**
 * @vitest-environment node
 */
import { describe, it, expect, vi } from 'vitest';
import type { ComponentType } from 'react';
import { renderToString } from 'react-dom/server';
import type { ThemeStylesheetProps } from '@salla.sa/twilight-theme-engine/tanstack';
import { HOME_ROUTE_ID, PRODUCT_ROUTE_ID } from '../../app/lib/routeIds';

const rendered = vi.hoisted(() => ({ stylesheet: null as ThemeStylesheetProps | null }));
const context = vi.hoisted(() => ({ locale: 'ar', dir: 'rtl' }));

// Stand-in for the engine's `rootHead`: the home SEO title as Organization name,
// the way `organizationSchema` writes it.
const engineRootHead = vi.hoisted(() => () => ({
  meta: [{ property: 'og:site_name', content: 'SVS STORE' }],
  scripts: [
    {
      type: 'application/ld+json',
      children: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'Organization',
        name: 'سلفة تمارا وتابي | كاش وحلول التقسيط المرن - SVS STORE',
      }),
    },
  ],
}));

vi.mock('@tanstack/react-router', () => ({
  Scripts: () => null,
  Outlet: () => null,
}));
vi.mock('@tanstack/react-router-devtools', () => ({ TanStackRouterDevtools: () => null }));
vi.mock('@salla.sa/twilight-theme-engine', () => ({
  TwilightProvider: ({ children }: { children?: unknown }) => children,
}));
vi.mock('@salla.sa/twilight-theme-engine/tanstack', () => ({
  // Like the engine: `head: rootHead` first, then the theme's options on top.
  createTwilightRootRoute: () => (options: Record<string, unknown>) => {
    const merged = { head: engineRootHead, ...options };
    return { ...merged, options: merged };
  },
  getTwilightContext: () => ({
    locale: context.locale,
    dir: context.dir,
    settings: { store: { name: 'SVS STORE' } },
  }),
  ThemeStylesheet: (props: ThemeStylesheetProps) => {
    rendered.stylesheet = props;
    return null;
  },
  ThemeHeadContent: () => null,
}));
vi.mock('virtual:twilight/schema', () => ({ default: {} }));
vi.mock('../../app/components/layout/ThemeLayout', () => ({ ThemeLayout: () => null }));
vi.mock('../../app/styles/app.css?url', () => ({ default: '/app.css' }));
vi.mock('../../app/styles/critical-header.scss?inline', () => ({ default: '.header{color:red}' }));
vi.mock('../../app/styles/critical-product.scss?inline', () => ({ default: '.pdp{color:blue}' }));

describe('root shell', () => {
  async function noscript(locale: string, dir: string) {
    context.locale = locale;
    context.dir = dir;
    try {
      const { Route } = await import('../../app/routes/__root');
      const Shell = (Route as unknown as { shellComponent: ComponentType }).shellComponent;
      const html = renderToString(<Shell />);
      return html.slice(html.indexOf('<noscript>'), html.indexOf('</noscript>'));
    } finally {
      context.locale = 'ar';
      context.dir = 'rtl';
    }
  }

  it('tells an Arabic shopper with JavaScript off how to turn it on, in Arabic', async () => {
    const text = await noscript('ar', 'rtl');
    expect(text).toContain('يجب تفعيل JavaScript في متصفحك');
    expect(text).toContain('طريقة تفعيل JavaScript في المتصفح');
    expect(text).not.toContain('To get full functionality');
  });

  it('keeps the English message on English pages', async () => {
    const text = await noscript('en', 'ltr');
    expect(text).toContain('To get full functionality of this site you need to enable JavaScript.');
    expect(text).toContain('To enable JavaScript on webpage');
  });
});

describe('root head', () => {
  it("paints home from its header's CSS and the product page from its own", async () => {
    const { Route } = await import('../../app/routes/__root');
    const Shell = (Route as unknown as { shellComponent: ComponentType }).shellComponent;

    renderToString(<Shell />);

    expect(rendered.stylesheet?.href).toBe('/app.css');
    expect(rendered.stylesheet?.critical).toEqual({
      [HOME_ROUTE_ID]: '.header{color:red}',
      [PRODUCT_ROUTE_ID]: '.pdp{color:blue}',
    });
  });

  it('names the Organization JSON-LD after the store, not the home SEO title', async () => {
    const { Route } = await import('../../app/routes/__root');
    const head = (Route as unknown as { options: { head: (ctx: unknown) => unknown } }).options
      .head;

    const result = head({}) as { scripts: { type: string; children: string }[] };
    const organization = JSON.parse(result.scripts[0].children);

    expect(organization['@type']).toBe('Organization');
    expect(organization.name).toBe('SVS STORE');
  });
});
