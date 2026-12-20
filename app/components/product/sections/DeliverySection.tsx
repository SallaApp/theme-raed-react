import { useEffect, useState } from 'react';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';
import { useTwilight } from '@salla.sa/twilight-theme-engine/providers';
import { trackPdp } from '../../../lib/trackPdp';
import { PriceAmount } from '../PriceAmount';
import type { PdpSectionProps } from './types';

/** Progress of one purchase towards the store's free-shipping minimum. */
export function freeShippingProgress(unitPrice: number, quantity: number, minimum: number) {
  const total = unitPrice * quantity;
  return {
    isFree: total >= minimum,
    remaining: Math.max(minimum - total, 0),
    percent: Math.min(Math.round((total / minimum) * 100), 100),
  };
}

type CartApi = { details?: () => Promise<{ data?: { cart?: { free_shipping_bar?: { minimum_amount?: number } | null } } }> };

/** The store's free-shipping minimum, from the cart (the only place the API sends it). */
function useFreeShippingMinimum(enabled: boolean): number {
  const [minimum, setMinimum] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    const salla = window.salla as unknown as { onReady?: () => Promise<unknown>; api?: { cart?: CartApi } } | undefined;
    void Promise.resolve(salla?.onReady?.())
      .then(() => salla?.api?.cart?.details?.())
      .then((res) => {
        if (!cancelled) setMinimum(Number(res?.data?.cart?.free_shipping_bar?.minimum_amount) || 0);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [enabled]);
  return minimum;
}

/** The quantity in the add-to-cart form (its stepper lives outside this section). */
function useFormQuantity(): number {
  const [quantity, setQuantity] = useState(1);
  useEffect(() => {
    const onChange = (e: Event) => {
      const input = e.target as HTMLInputElement | null;
      if (input?.name !== 'quantity') return;
      const value = Math.floor(Number(input.value));
      setQuantity(value > 0 ? value : 1);
    };
    document.addEventListener('change', onChange);
    return () => document.removeEventListener('change', onChange);
  }, []);
  return quantity;
}

/**
 * When the product arrives and what free shipping it earns. Draws nothing (so no frame
 * and no divider) when the store gives neither.
 */
export function DeliverySection({ product }: PdpSectionProps) {
  const { t } = useTranslation();
  const { store } = useTwilight();
  const promise = store.shipping?.express_delivery_promise;
  const delivery = typeof promise === 'string' ? promise.trim() : '';
  const needsShipping = product.is_require_shipping;
  const minimum = useFreeShippingMinimum(needsShipping);
  const quantity = useFormQuantity();
  const unitPrice = Number(product.sale_price ?? product.price) || 0;
  const free = minimum > 0 && needsShipping ? freeShippingProgress(unitPrice, quantity, minimum) : null;
  // The design's fallback when the store sends no date: a range, for products that ship.
  const eta = delivery || (needsShipping ? t('pages.products.delivery_estimate_range') : '');
  const visible = Boolean(eta || free);

  useEffect(() => {
    if (visible) trackPdp('delivery_info_viewed', { product_id: Number(product.id) });
  }, [visible, product.id]);

  if (!visible) return null;
  return (
    <div className="pdp-delivery text-sm" data-testid="pdp-delivery">
      {eta && (
        <p className="pdp-delivery__eta flex items-center gap-3" data-testid="pdp-delivery-eta">
          <i className="sicon-calendar shrink-0 text-xl text-gray-800" aria-hidden="true" />
          {eta}
        </p>
      )}
      {free && (
        <div className={`pdp-delivery__free flex items-start gap-3${eta ? ' mt-3' : ''}`} data-testid="pdp-delivery-free-shipping">
          <i className="sicon-shipping-fast shrink-0 text-xl text-gray-800" aria-hidden="true" />
          <div className="flex-1">
          {free.isFree ? (
            <p className="font-bold text-green-700">
              {t('pages.products.free_shipping_over')} <PriceAmount amount={minimum} currency={product.currency} />
            </p>
          ) : (
            <>
              <p>
                {t('pages.products.add_for_free_shipping')} <PriceAmount amount={free.remaining} currency={product.currency} />{' '}
                {t('pages.products.for_free_shipping')}
              </p>
              <div className="mt-2 h-2 rounded-full bg-gray-200 dark:bg-white/10" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={free.percent}>
                <div className="h-2 rounded-full bg-primary transition-all" style={{ width: `${free.percent}%` }} data-testid="pdp-delivery-progress" />
              </div>
            </>
          )}
          </div>
        </div>
      )}
    </div>
  );
}
