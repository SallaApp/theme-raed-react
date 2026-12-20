import { useEffect, useState } from 'react';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';
import { getActiveCurrency } from '@salla.sa/twilight-theme-engine/api/client';
import { useTwilight } from '@salla.sa/twilight-theme-engine/providers';
import { PriceAmount } from '../PriceAmount';
import { CardsRow } from './CardsRow';
import { offerSaving, type ProductOffer } from '../../../lib/offerSaving';
import { trackPdp } from '../../../lib/trackPdp';
import type { PdpSectionProps } from './types';

type SallaApi = {
  onReady?: () => Promise<unknown>;
  api?: {
    withoutNotifier?: <T>(run: () => Promise<T>) => Promise<T>;
    request: (url: string) => Promise<{ data?: unknown }>;
  };
};

/** The offers that apply to a product; none until they load, and on any failure. */
function useProductOffers(productId: number, enabled: boolean): ProductOffer[] {
  const [loaded, setLoaded] = useState<{ id: number; offers: ProductOffer[] }>();

  useEffect(() => {
    const salla = window.salla as unknown as SallaApi | undefined;
    if (!enabled || !salla?.api) return;
    let alive = true;
    void Promise.resolve(salla.onReady?.())
      .then(() => {
        const request = () => salla.api!.request(`offers/product/${productId}`);
        return salla.api!.withoutNotifier ? salla.api!.withoutNotifier(request) : request();
      })
      .then((response) => {
        if (alive && Array.isArray(response?.data)) {
          setLoaded({ id: productId, offers: response.data as ProductOffer[] });
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [productId, enabled]);

  return loaded?.id === productId ? loaded.offers : [];
}

/** One card per offer on this product, with what it saves on one unit. */
export function SavingsSection({ product }: PdpSectionProps) {
  const { t } = useTranslation();
  const { store } = useTwilight();
  const offers = useProductOffers(
    product.id,
    store?.settings?.product?.show_special_offers !== false && !product.is_out_of_stock
  );

  if (!offers.length || product.is_out_of_stock) return null;

  const currency = getActiveCurrency(product.currency);
  const price = Number(product.is_on_sale ? product.sale_price : product.price);

  const open = (offer: ProductOffer) => {
    trackPdp('saving_card_tapped', {
      product_id: product.id,
      offer_id: offer.id,
      offer_type: offer.type,
    });
    document
      .querySelector('.pdp-section--offers:not(:empty)')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="pdp-savings" data-testid="pdp-savings">
      <CardsRow
        icon="sicon-tag"
        title={
          <>
            <b>
              {offers.length} {t('pages.products.ways_to_save_short')}
            </b>{' '}
            {t('pages.products.on_this_product')}
          </>
        }
      >
        {offers.map((offer) => {
          const saving = offerSaving(offer, price, currency === product.currency);
          return (
            <button
              key={offer.id}
              type="button"
              className="pdp-card"
              onClick={() => open(offer)}
              data-testid="pdp-saving-card"
            >
              <span className="block text-sm font-bold">{offer.title}</span>
              {saving ? (
                <span className="block text-sm text-green-700">
                  {t('pages.products.save')} <PriceAmount amount={saving} currency={currency} />
                </span>
              ) : offer.description ? (
                <span className="block text-xs text-gray-500">{offer.description}</span>
              ) : null}
            </button>
          );
        })}
      </CardsRow>
    </div>
  );
}
