/**
 * @vitest-environment node
 */
import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest';
import { Fragment, type ComponentType, type ReactNode } from 'react';
import { renderToString } from 'react-dom/server';

type Handler = (context: unknown) => ReactNode;

const state = vi.hoisted(() => ({
  settings: undefined as Record<string, unknown> | undefined,
  provider: null as { addToCartToast?: boolean } | null,
  hooks: new Map<string, unknown[]>(),
}));

vi.mock('@tanstack/react-router', () => ({ Scripts: () => null, Outlet: () => null }));
vi.mock('@tanstack/react-router-devtools', () => ({ TanStackRouterDevtools: () => null }));
vi.mock('@salla.sa/twilight-theme-engine', () => ({
  TwilightProvider: (props: { addToCartToast?: boolean }) => {
    state.provider = props;
    return null;
  },
}));
vi.mock('@salla.sa/twilight-theme-engine/tanstack', () => ({
  createTwilightRootRoute: () => (options: Record<string, unknown>) => ({ ...options, options }),
  getTwilightContext: () => ({
    locale: 'ar',
    dir: 'rtl',
    settings: { store: { name: 'Store' }, theme: { settings: state.settings } },
  }),
  ThemeStylesheet: () => null,
  ThemeHeadContent: () => null,
}));
vi.mock('@salla.sa/twilight-theme-engine/hooks', () => ({
  HookName: { BODY_END: 'body:end', PRODUCT_DESCRIPTION: 'product:single.description' },
  hookRegistry: {
    register: (name: string, handler: unknown) => {
      state.hooks.set(name, [...(state.hooks.get(name) ?? []), handler]);
    },
  },
}));
vi.mock('@salla.sa/twilight-theme-engine/home', () => ({ PageBlocks: () => null }));
vi.mock('virtual:twilight/theme-translations', () => ({ default: {} }));
vi.mock('virtual:twilight/schema', () => ({ default: {} }));
vi.mock('../../app/components/layout/ThemeLayout', () => ({ ThemeLayout: () => null }));
vi.mock('../../app/components/cart', () => ({ AddProductToast: () => <i>enhanced</i> }));
vi.mock('../../app/components/product', () => ({ DigitalFilesSettings: () => null }));
vi.mock('../../app/styles/app.css?url', () => ({ default: '/app.css' }));
vi.mock('../../app/styles/critical.scss?inline', () => ({ default: '' }));
vi.mock('../../app/styles/critical-product.scss?inline', () => ({ default: '' }));

describe('add-to-cart notification', () => {
  beforeAll(async () => {
    const { registerThemeHooks } = await import('../../app/hooks');
    registerThemeHooks();
  });

  beforeEach(() => {
    state.provider = null;
  });

  it.each([
    { name: 'on', settings: { enable_add_product_toast: true }, enhanced: true },
    { name: 'off', settings: { enable_add_product_toast: false }, enhanced: false },
    { name: 'never saved', settings: {}, enhanced: true },
    { name: 'missing with all settings', settings: undefined, enhanced: true },
  ])('is shown once when the setting is $name', async ({ settings, enhanced }) => {
    state.settings = settings;
    const { Route } = await import('../../app/routes/__root');
    const Shell = (Route as unknown as { shellComponent: ComponentType }).shellComponent;
    renderToString(<Shell />);

    const handlers = (state.hooks.get('body:end') ?? []) as Handler[];
    const bodyEnd = renderToString(
      <>
        {handlers.map((handler, index) => (
          <Fragment key={index}>{handler({ twilight: { theme: { settings } } })}</Fragment>
        ))}
      </>
    );

    expect(bodyEnd.includes('enhanced')).toBe(enhanced);
    // The engine's plain toast is the exact opposite: never both, never neither.
    expect(state.provider?.addToCartToast).toBe(!enhanced);
  });
});
