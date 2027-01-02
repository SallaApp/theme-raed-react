import { createFileRoute } from '@tanstack/react-router';
import { page as pageApi } from '@salla.sa/twilight-theme-engine/api/page';
import { PageSingle as EnginePageSingle } from '@salla.sa/twilight-theme-engine/routes/page';
import { notFound } from '@salla.sa/twilight-theme-engine/providers';
import { withThemeHead } from '../lib/seoHead';
import { PageSingle, type PageSingleProps } from '../components/page/PageSingle';

export const Route = createFileRoute('/{-$locale}/$slug/page-{$id}')({
  loader: async ({ params }): Promise<PageSingleProps> => {
    // As the engine's own page loader: a page id is a number. Anything else is a
    // 404 here, not a Store API call (`pages/{id}`, sent as is) that fails some
    // other way and shows the error page.
    if (!/^\d+$/.test(params.id)) throw notFound();
    const data = await pageApi.findOrThrow(params.id);
    return {
      page: {
        // RouteId.PAGE_SINGLE, which the engine does not export.
        slug: 'page-single',
        id: data.id,
        title: data.name,
        url: data.url,
        content: data.content,
        metadata: data.metadata,
        created_at: data.created_at,
        type: data.type,
      },
    };
  },
  head: withThemeHead(EnginePageSingle),
  component: PageSingleComponent,
});

function PageSingleComponent() {
  const data = Route.useLoaderData();
  return <PageSingle {...data} />;
}
