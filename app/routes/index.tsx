import { createFileRoute } from '@tanstack/react-router';
import { Home, homeSearch } from '@salla.sa/twilight-theme-engine/routes/home';
import type { HomeLoaderData } from '@salla.sa/twilight-theme-engine/routes/home';
import { HomeSkeleton } from '@salla.sa/twilight-theme-engine/skeleton';
import { withHead } from '@salla.sa/twilight-theme-engine/tanstack';
import { firstProductsBlock, loadFirstBlockProducts } from '../lib/firstBlockProducts';
import cardsCriticalCss from '../styles/critical-cards.scss?inline';

/**
 * Home (index) route configuration.
 * Loads page data via loader and renders the Home component. The server also loads the
 * first block's products, so their pictures are in the HTML.
 */
export const Route = createFileRoute('/{-$locale}/')({
  ...homeSearch,
  loader: async ({ deps, params, context }): Promise<HomeLoaderData> => {
    const data = await Home.loader({ search: deps, locale: params.locale });
    if (typeof window === 'undefined') {
      await loadFirstBlockProducts(data.components, context.queryClient);
    }
    return data;
  },
  head: withHead(Home),
  pendingComponent: () => <HomeSkeleton />,
  component: HomeComponent,
});

/**
 * Home page component.
 * Uses Route.useLoaderData() to access the data loaded by the route loader,
 * following React best practices for data fetching in route components.
 */
function HomeComponent() {
  const data: HomeLoaderData = Route.useLoaderData();
  return (
    <>
      {/* The first paint has no full stylesheet yet, and critical.scss leaves product cards out.
          Server only: `precedence` puts it in the <head>, before the full sheet joins it. */}
      {import.meta.env.SSR && firstProductsBlock(data.components) && (
        <style href="critical-cards" precedence="theme-critical">
          {cardsCriticalCss}
        </style>
      )}
      <Home.Component {...data} />
    </>
  );
}
