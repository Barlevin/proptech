import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Heart, Sparkles } from 'lucide-react';
import { EmptyState, Page, PageHeader, Skeleton } from '../../design';
import { InterestedBuyerRow } from './InterestedBuyerRow';
import { useInterestedBuyers, usePropertyStats } from './api';

export default function InterestedBuyersPage() {
  const { t } = useTranslation();
  const { id } = useParams();
  const { data, isLoading } = useInterestedBuyers(id);
  const { data: stats } = usePropertyStats(id);

  return (
    <Page withNav>
      <PageHeader title={t('interested.title')} subtitle={t('interested.subtitle')} backTo="/seller" />
      <div className="px-5">
        {stats && stats.matchingBuyers > 0 && (
          <div className="mb-4 flex items-center gap-3 rounded-3xl bg-ink-900 p-4 text-white">
            <Sparkles className="size-5 shrink-0 text-coral-400" />
            <p className="text-sm">{t('dashboard.matchingBuyersDesc', { count: stats.matchingBuyers })}</p>
          </div>
        )}
        {isLoading ? (
          <div className="space-y-2.5 lg:grid lg:grid-cols-2 lg:gap-3 lg:space-y-0">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-18 rounded-3xl" />)}</div>
        ) : data?.length ? (
          <ul className="space-y-2.5 lg:grid lg:grid-cols-2 lg:gap-3 lg:space-y-0">
            {data.map((b) => <InterestedBuyerRow key={b.matchId} buyer={b} />)}
          </ul>
        ) : (
          <EmptyState icon={<Heart className="size-8" />} title={t('interested.empty')} description={t('interested.emptyDesc')} />
        )}
      </div>
    </Page>
  );
}
