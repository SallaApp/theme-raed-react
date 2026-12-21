import { SallaSocialShare } from '@salla.sa/twilight-components-react/social-share';
import { SallaQuickOrder } from '@salla.sa/twilight-components-react/quick-order';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';
import { useTwilight } from '@salla.sa/twilight-theme-engine/providers';
import { AddToCartForm } from '../AddToCartForm';
import { TopReview } from './TopReview';
import { RedeemCard } from './RedeemCard';
import type { PdpSectionProps } from './types';

/** Options, quantity and the buy buttons (the phone's sticky bar is part of the form). */
export function PurchaseSection({ product }: PdpSectionProps) {
  const { theme, store } = useTwilight();
  const { t } = useTranslation();
  // Only claims the store's data backs: there is none for returns or authenticity,
  // and free shipping is stated by the delivery section below.
  const securePayment = Boolean(
    (store?.settings as { is_salla_gateway?: boolean } | undefined)?.is_salla_gateway
  );
  return (
    <>
      <AddToCartForm
        product={product}
        stickyAddToCart={theme.settings.sticky_add_to_cart !== false}
        optionButtons
      />
      <TopReview product={product} />
      {securePayment && !product.is_out_of_stock ? (
        <ul className="pdp-trust" data-testid="pdp-trust">
          <li>
            <i className="sicon-lock" aria-hidden="true" />
            {t('pages.products.secure_payment')}
          </li>
        </ul>
      ) : null}
    </>
  );
}

/** Quick order and share: the design puts them after the delivery rows. */
export function PurchaseExtras({ product }: { product: PdpSectionProps['product'] }) {
  const { t } = useTranslation();
  return (
    <>
      <RedeemCard product={product} />
      <SallaQuickOrder className="block" />
      <div className="pdp-share" data-testid="pdp-share">
        <span>{t('pages.products.share_product')}</span>
        <SallaSocialShare aria-label={t('pages.products.share_product')} />
      </div>
    </>
  );
}
