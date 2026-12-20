import { useEffect, useState } from 'react';
import { SallaLoyalty } from '@salla.sa/twilight-components-react/loyalty';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';
import { useTwilight } from '@salla.sa/twilight-theme-engine/providers';
import type { Product } from '@salla.sa/twilight-theme-engine/types';

interface Program {
  prizes?: { items?: { product_id?: number | null; cost_points?: number }[] }[];
}

type SallaApi = {
  onReady?: () => Promise<unknown>;
  api?: { withoutNotifier?: <T>(run: () => Promise<T>) => Promise<T> };
  loyalty?: { getProgram?: () => Promise<{ data?: Program }> };
  event?: { dispatch: (name: string) => void };
};

const sdk = () => window.salla as unknown as SallaApi | undefined;

/** Points this product costs as a loyalty reward; 0 when it isn't one. */
function useRewardCost(productId: number, enabled: boolean): number {
  const [loaded, setLoaded] = useState<{ id: number; cost: number }>();

  useEffect(() => {
    const salla = sdk();
    if (!enabled || !salla?.loyalty?.getProgram) return;
    let alive = true;
    void Promise.resolve(salla.onReady?.())
      .then(() => {
        const request = () => salla.loyalty!.getProgram!();
        return salla.api?.withoutNotifier ? salla.api.withoutNotifier(request) : request();
      })
      .then((response) => {
        const prize = response?.data?.prizes
          ?.flatMap((group) => group.items ?? [])
          .find((item) => Number(item.product_id) === Number(productId));
        if (alive) setLoaded({ id: productId, cost: prize?.cost_points ?? 0 });
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [productId, enabled]);

  return loaded?.id === productId ? loaded.cost : 0;
}

/** "Want it free?" when the store's loyalty program gives this product for points. */
export function RedeemCard({ product }: { product: Product }) {
  const { t } = useTranslation();
  const { store } = useTwilight();
  const enabled = Boolean(
    (store?.settings as { is_loyalty_enabled?: boolean } | undefined)?.is_loyalty_enabled
  );
  const cost = useRewardCost(product.id, enabled);
  if (!cost) return null;

  return (
    <div className="pdp-redeem" data-testid="pdp-redeem">
      <span>
        <b className="block text-base">{t('pages.products.free_with_points')}</b>
        <small className="block text-gray-500">
          {cost} {t('pages.products.points_for_product')}
        </small>
      </span>
      <button type="button" onClick={() => sdk()?.event?.dispatch('loyalty::open')}>
        {t('pages.products.redeem_points')}
      </button>
      {/* Listens for `loyalty::open` and owns the rewards dialog; its own widget stays empty. */}
      <SallaLoyalty>
        <span slot="widget" />
      </SallaLoyalty>
    </div>
  );
}
