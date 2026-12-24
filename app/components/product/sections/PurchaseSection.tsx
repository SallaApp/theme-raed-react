import { SallaSocialShare } from '@salla.sa/twilight-components-react/social-share';
import { SallaQuickOrder } from '@salla.sa/twilight-components-react/quick-order';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';
import { useTwilight } from '@salla.sa/twilight-theme-engine/providers';
import { ProductRewardCard, ProductTopReview } from '@salla.sa/twilight-theme-engine/product';
import type { Product } from '@salla.sa/twilight-theme-engine/types';
import { AddToCartForm } from '../AddToCartForm';

/** Options, quantity and the buy buttons (the phone's sticky bar is part of the form). */
export function PurchaseSection({ product }: { product: Product }) {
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
      <ProductTopReview product={product} href="#pdp-reviews" />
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
export function PurchaseExtras({ product }: { product: Product }) {
  const { t } = useTranslation();
  return (
    <>
      <ProductRewardCard product={product} />
      <SallaQuickOrder className="block" />
      <div className="pdp-share" data-testid="pdp-share">
        <span>{t('pages.products.share_product')}</span>
        <SallaSocialShare aria-label={t('pages.products.share_product')} />
      </div>
    </>
  );
}
