/**
 * @vitest-environment node
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

const findOrThrow = vi.fn();
class NotFound extends Error {}

vi.mock('@tanstack/react-router', () => ({
  createFileRoute: () => (options: unknown) => options,
}));
vi.mock('@salla.sa/twilight-theme-engine/api/page', () => ({
  page: { findOrThrow: (id: string) => findOrThrow(id) },
}));
vi.mock('@salla.sa/twilight-theme-engine/routes/page', () => ({ PageSingle: {} }));
vi.mock('@salla.sa/twilight-theme-engine/providers', () => ({
  notFound: () => new NotFound('Not Found'),
}));
vi.mock('../../app/lib/seoHead', () => ({ withThemeHead: () => () => ({}) }));
vi.mock('../../app/components/page/PageSingle', () => ({ PageSingle: () => null }));

type Loader = (ctx: { params: { id: string } }) => Promise<{ page: { id: unknown } }>;

async function loader(): Promise<Loader> {
  const { Route } = await import('../../app/routes/$slug.page-$id');
  return (Route as unknown as { loader: Loader }).loader;
}

beforeEach(() => {
  findOrThrow.mockReset();
  findOrThrow.mockResolvedValue({ id: 7, name: 'About', url: '/about/page-7', content: '' });
});

describe('static page route', () => {
  it('loads a page by its numeric id', async () => {
    const data = await (await loader())({ params: { id: '7' } });
    expect(findOrThrow).toHaveBeenCalledWith('7');
    expect(data.page.id).toBe(7);
  });

  it.each(['abc', '7abc', '..%2Fcart', ''])(
    'is a 404 for a non-numeric id (%s), without asking the API',
    async (id) => {
      await expect((await loader())({ params: { id } })).rejects.toBeInstanceOf(NotFound);
      expect(findOrThrow).not.toHaveBeenCalled();
    }
  );
});
