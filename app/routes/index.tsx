import { createFileRoute } from '@tanstack/react-router';
import { Home, homeSearch } from '@salla.sa/twilight-theme-engine/routes/home';
import type { HomeLoaderData } from '@salla.sa/twilight-theme-engine/routes/home';
import { HomeSkeleton } from '@salla.sa/twilight-theme-engine/skeleton';
import { withHead } from '@salla.sa/twilight-theme-engine/tanstack';
import { firstProductsBlock, loadFirstBlockProducts } from '../lib/firstBlockProducts';
import { FirstPaintStyle } from '../components/common/FirstPaintStyle';
import cardsCriticalCss from '../styles/critical-cards.scss?inline';

/**
 * Home (index) route configuration.
 * Loads page data via loader and renders the Home component. The server also loads the
 * first products block's products, so they are in the HTML.
 */
export const Route = createFileRoute('/{-$locale}/')({
  ...homeSearch,
  loader: async ({ deps, params, context }): Promise<HomeLoaderData> => {
    const data = await Home.loader({ search: deps, locale: params.locale });
    if (typeof window !== 'undefined' || !data.components) return data;
    return {
      ...data,
      components: await loadFirstBlockProducts(data.components, context.queryClient),
    };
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
      {/* The first paint has no full stylesheet yet, and critical.scss leaves product cards out. */}
      {firstProductsBlock(data.components) && (
        <FirstPaintStyle css={import.meta.env.SSR ? cardsCriticalCss : ''} />
      )}
      <Home.Component {...data} />
    </>
  );
}
