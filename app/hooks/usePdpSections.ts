import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { home } from '@salla.sa/twilight-theme-engine/api/home';
import { PDP_SECTIONS_HOOK, resolvePdpSections, type PdpSection } from '../lib/pdpSections';

/**
 * The product page's sections, in the order and with the fields the merchant saved in
 * the theme editor, over the theme defaults.
 *
 * Read in the browser, like the merchant's page blocks (`PageBlocks`): the server
 * renders the defaults, and a store that saved nothing (or an API that fails) keeps
 * them. Sections are store-wide; the product id only scopes the request the way the
 * editor's internal pages expect.
 */
export function usePdpSections(productId: number | string): { sections: PdpSection[]; settled: boolean } {
  const scope = useMemo(() => ({ product_id: productId }), [productId]);
  const { data, isFetched } = useQuery({
    ...home.queries.blocks(PDP_SECTIONS_HOOK, scope),
    retry: 1,
    staleTime: 5 * 60 * 1000,
  });
  const sections = useMemo(() => resolvePdpSections(data ?? []), [data]);
  // `settled`: the saved sections arrived (or failed), so `sections` is final.
  return { sections, settled: isFetched };
}
