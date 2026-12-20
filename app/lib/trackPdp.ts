import type { Product } from '@salla.sa/twilight-theme-engine/types';

/** Product page tracking events, as they go out on the SDK event bus. */
export type PdpEvents = {
  pdp_viewed: { product_id: number; layout: 'sections' | 'classic'; sticky_enabled: boolean;
    /** Keys of the sections the page draws, in page order; empty for the classic layout. */
    sections: string[];
  };
  sticky_atc_tapped: {
    product_id: number;
    device: 'desktop' | 'mobile';
    price: Product['sale_price'] | Product['price'];
    currency: string;
  };
  rating_link_tapped: {
    product_id: number;
  };
  delivery_info_viewed: {
    product_id: number;
  };
  saving_card_tapped: {
    product_id: number;
    offer_id: number;
    offer_type: string;
  };
  installment_card_tapped: {
    product_id: number;
    provider: string;
  };
  option_selected: {
    product_id: number;
    option_id: string;
    value: string;
  };
  add_to_cart_blocked: {
    product_id: number;
    reason: 'required_option' | 'required_field';
  };
};

/**
 * Sends a product page event once the SDK is ready. It reaches the warehouse only if
 * `@salla.sa/analytics` has a handler for the name and the store opted into it.
 */
export function trackPdp<E extends keyof PdpEvents>(event: E, payload: PdpEvents[E]): void {
  if (typeof window === 'undefined') return;
  const salla = window.salla;
  void Promise.resolve(salla?.onReady?.()).then(() => salla?.event?.dispatch?.(event, payload));
}
