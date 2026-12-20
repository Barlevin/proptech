import { useTranslation } from 'react-i18next';
import { Card, SectionTitle, Skeleton } from '../../design';
import { formatDate, formatNumber, formatPrice } from '../../lib/format';
import { useNearbyDeals } from './api';

export function NearbyDealsCard({ propertyId }: { propertyId: string }) {
  const { t } = useTranslation();
  const { data, isLoading } = useNearbyDeals(propertyId);

  return (
    <Card>
      <SectionTitle>{t('dashboard.nearbyDeals.title')}</SectionTitle>
      {isLoading ? (
        <Skeleton className="h-24 rounded-2xl" />
      ) : !data || data.deals.length === 0 ? (
        <p className="text-sm text-ink-500">{t('dashboard.nearbyDeals.empty')}</p>
      ) : (
        <>
          {data.scope && <p className="mb-2 text-xs font-medium text-ink-500">{t(`dashboard.nearbyDeals.scope.${data.scope}`)}</p>}
          <ul>
            {data.deals.map((d, i) => (
              <li key={i} className="flex items-center justify-between border-t border-line py-2.5 text-sm first:border-t-0">
                <div>
                  <div className="font-semibold text-ink-800">{d.street}</div>
                  <div className="text-xs text-ink-500">
                    {formatNumber(d.rooms)} {t('common.roomsShort')} · {d.sqft} {t('common.sqm')} ·{' '}
                    {formatDate(d.dealDate, { month: 'short', year: 'numeric' })}
                    {d.distanceM != null && <> · {t('dashboard.nearbyDeals.away', { m: formatNumber(d.distanceM) })}</>}
                  </div>
                </div>
                <div className="tabular font-bold">{formatPrice(d.dealPrice, { compact: true })}</div>
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  );
}
