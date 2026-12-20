import { SallaInstallment } from '@salla.sa/twilight-components-react/installment';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';
import { getActiveCurrency } from '@salla.sa/twilight-theme-engine/api/client';
import { useTwilight } from '@salla.sa/twilight-theme-engine/providers';
import { PriceAmount } from '../PriceAmount';
import { useHydrated } from '../../../hooks/useHydrated';
import { CardsRow } from './CardsRow';
import { trackPdp } from '../../../lib/trackPdp';
import type { PdpSectionProps } from './types';

/** How many payments each provider splits into; Emkan is offered in riyals only. */
const PAYMENTS: Record<string, number> = { tabby: 4, tamara: 4, mispay: 4, emkan: 5 };

const money = (value: number) => value.toFixed(2).replace(/\.00$/, '');

/** The provider's logo from Salla's asset CDN, which only the browser's SDK knows. */
function ProviderLogo({ provider, name }: { provider: string; name: string }) {
  const hydrated = useHydrated();
  const salla = hydrated
    ? (window.salla as unknown as { url?: { assetsCdn?: (path: string) => string } } | undefined)
    : undefined;
  const src = salla?.url?.assetsCdn?.(`images/payment/png/${provider}.png`);
  return src ? (
    <img className="pdp-card__logo" src={src} alt={name} loading="lazy" />
  ) : (
    <span className="text-sm font-bold">{name}</span>
  );
}

/**
 * One card per installment provider the store enabled. A provider whose number of
 * payments the theme doesn't know keeps the SDK's own widgets for all of them.
 */
export function InstallmentsSection({ product }: PdpSectionProps) {
  const { t } = useTranslation();
  const { store } = useTwilight();
  const settings = (store?.settings as { installments?: unknown } | undefined)?.installments;
  const enabled =
    settings && typeof settings === 'object'
      ? Object.entries(settings)
          .filter(([, value]) => Boolean(value))
          .map(([key]) => key)
      : [];

  const price = Number(product.is_on_sale ? product.sale_price : product.price);
  if (!enabled.length || product.is_out_of_stock || !(price > 0)) return null;

  const currency = getActiveCurrency(product.currency);

  if (enabled.some((key) => !PAYMENTS[key])) {
    const base = product.base_currency_price;
    return (
      <SallaInstallment price={String(typeof base === 'object' ? base.amount : base)} />
    );
  }

  const providers = enabled.filter((key) => key !== 'emkan' || currency === 'SAR');
  if (!providers.length) return null;
  const lowest = price / Math.max(...providers.map((key) => PAYMENTS[key]));

  const tap = (provider: string) =>
    trackPdp('installment_card_tapped', { product_id: product.id, provider });

  const terms = (provider: string) => (
    <>
      {PAYMENTS[provider]} {t('pages.products.payments_of')}{' '}
      <PriceAmount amount={money(price / PAYMENTS[provider])} currency={currency} />
    </>
  );

  if (providers.length === 1) {
    const [only] = providers;
    return (
      <button
        type="button"
        className="pdp-installments text-sm text-start"
        onClick={() => tap(only)}
        data-testid="pdp-installment-line"
      >
        <b>{t(`pages.products.provider_${only}`)}</b>: {terms(only)}
      </button>
    );
  }

  return (
    <div className="pdp-installments" data-testid="pdp-installments">
      <CardsRow
        icon="sicon-creditcard"
        title={
          <>
            {t('pages.products.pay_from')}{' '}
            <b>
              <PriceAmount amount={money(lowest)} currency={currency} />
              {t('pages.products.per_month')}
            </b>{' '}
            · {providers.length} {t('pages.products.payment_options')}
          </>
        }
      >
        {providers.map((provider) => (
          <button
            key={provider}
            type="button"
            className="pdp-card"
            onClick={() => tap(provider)}
            data-testid="pdp-installment-card"
          >
            <ProviderLogo provider={provider} name={t(`pages.products.provider_${provider}`)} />
            <span className="text-xs text-gray-500">{terms(provider)}</span>
          </button>
        ))}
      </CardsRow>
    </div>
  );
}
