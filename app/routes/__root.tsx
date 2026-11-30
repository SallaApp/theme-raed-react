import { lazy, Suspense } from 'react';
import { Scripts, Outlet } from '@tanstack/react-router';
import { TwilightProvider } from '@salla.sa/twilight-theme-engine';
import {
  createTwilightRootRoute,
  getTwilightContext,
  ThemeHeadContent,
  ThemeStylesheet,
} from '@salla.sa/twilight-theme-engine/tanstack';
import { TanStackRouterDevtools } from '@tanstack/react-router-devtools';
import themeTranslations from 'virtual:twilight/theme-translations';
import devSchema from 'virtual:twilight/schema';
import { ThemeLayout } from '../components/layout/ThemeLayout';
import { colorScheme, colorSchemeMeta, settingsColorScheme, type ColorScheme } from '../lib/colorScheme';
import { HOME_ROUTE_ID, PRODUCT_ROUTE_ID } from '../lib/routeIds';
import appCssUrl from '../styles/app.css?url';
import homeCriticalCss from '../styles/critical.scss?inline';
import productCriticalCss from '../styles/critical-product.scss?inline';

// Dev-only: reads the theme's local twilight.json (settings + components),
// fills defaults, and lets you edit them live. Imported from the engine's `/dev`
// subpath under an import.meta.env.DEV gate so it is tree-shaken from prod builds.
const DevSettingsWidget = import.meta.env.DEV
  ? lazy(() =>
      import('@salla.sa/twilight-theme-engine/dev').then((m) => ({ default: m.DevSettingsWidget }))
    )
  : null;

export const Route = createTwilightRootRoute()({
  shellComponent: RootComponent,
});

// Server-only strings: the client bundle skips them; hydration adopts the inlined <style> by its href.
const CRITICAL_CSS = {
  [HOME_ROUTE_ID]: import.meta.env.SSR ? homeCriticalCss : '',
  [PRODUCT_ROUTE_ID]: import.meta.env.SSR ? productCriticalCss : '',
};

/**
 * Dev only: a value set in the dev settings widget. The engine merges those into
 * the theme settings inside its provider, below this route, so `ctx.settings`
 * lacks them and the server would paint the store's value, then the client the
 * widget's. They sit on the global `virtual:twilight/schema` (imported above)
 * fills on both sides. Not a public engine API: if it moves, dev falls back to the
 * store's value (one flash), and production never reads it.
 */
function devSettingOverride(id: string): unknown {
  if (!import.meta.env.DEV) return undefined;
  const state = (
    globalThis as {
      __twilightDevPreview__?: { enabled?: boolean; settings?: Record<string, unknown> };
    }
  ).__twilightDevPreview__;
  return state?.enabled ? state.settings?.[id] : undefined;
}

/**
 * The merchant's `dark_mode` setting, read here so the server renders it on <html>
 * and the first paint is already in the right colours. `settings` throws while the
 * store context is empty; that page renders light, as before.
 */
function readColorScheme(ctx: ReturnType<typeof getTwilightContext>): ColorScheme {
  try {
    const devOverride = devSettingOverride('dark_mode');
    if (devOverride !== undefined) return colorScheme(devOverride);
    return settingsColorScheme(ctx.settings.theme?.settings);
  } catch {
    return 'light';
  }
}

function RootComponent() {
  const ctx = getTwilightContext();
  const scheme = readColorScheme(ctx);
  return (
    <html lang={ctx.locale} dir={ctx.dir} data-color-scheme={scheme} suppressHydrationWarning>
      <head>
        <meta charSet="UTF-8" />
        <meta name="color-scheme" content={colorSchemeMeta(scheme)} />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        {/* Home and product paint from inline critical CSS; `bootClient` adds the full sheet once
            their first screen has painted. Other routes: the full sheet blocks, as before. */}
        <ThemeStylesheet href={appCssUrl} critical={CRITICAL_CSS} />
        <ThemeHeadContent />
      </head>
      <body suppressHydrationWarning>
        <noscript>
          To get full functionality of this site you need to enable JavaScript.
          <a href="https://www.enable-javascript.com/" rel="noreferrer" target="_blank">
            To enable JavaScript on webpage
          </a>
          .
        </noscript>
        <TwilightProvider
          translations={themeTranslations}
          layout={ThemeLayout}
          toastMobilePosition="top-center"
        >
          <Outlet />
        </TwilightProvider>
        <TanStackRouterDevtools position="bottom-right" />
        {DevSettingsWidget && (
          <Suspense fallback={null}>
            <DevSettingsWidget schema={devSchema} />
          </Suspense>
        )}
        <Scripts />
      </body>
    </html>
  );
}
