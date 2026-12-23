import { createFileRoute } from '@tanstack/react-router';
import { Home } from '@salla.sa/twilight-theme-engine/routes/home';
import type { HomeLoaderData } from '@salla.sa/twilight-theme-engine/routes/home';
import { HomeSkeleton } from '@salla.sa/twilight-theme-engine/skeleton';
import { withHead } from '@salla.sa/twilight-theme-engine/tanstack';
import { withBannerSizes } from '../lib/bannerSizes';

/**
 * Home (index) route configuration.
 * Loads page data via loader and renders the Home component.
 * The engine's route, plus the banners' real dimensions in the loaded blocks.
 */
export const Route = createFileRoute('/{-$locale}/')({
  loader: async ({ params }): Promise<HomeLoaderData> => {
    const data = await Home.loader({ locale: params.locale });
    return { ...data, components: await withBannerSizes(data.components) };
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
  return <Home.Component {...data} />;
}
