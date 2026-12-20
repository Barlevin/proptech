import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { BadgeCheck, Eye, Heart, Home, Pencil, Plus, Sparkles, Users, Wallet } from 'lucide-react';
import type { PropertyDto } from '@proptech/shared';
import {
  ActivityChart,
  Badge,
  Button,
  Card,
  Chip,
  EmptyState,
  IconButton,
  Page,
  PageHeader,
  SectionTitle,
  Skeleton,
  StatCard,
} from '../../design';
import { api } from '../../lib/api';
import { formatDate, formatNumber, formatPrice } from '../../lib/format';
import { useLocalizedName } from '../../lib/queries';
import { errorMessage } from '../../lib/utils';
import { useSession } from '../../stores/session';
import { MarketPositionBar } from '../valuation/MarketPositionBar';
import { useMyProperties } from '../seller-onboarding/api';
import { InterestedBuyerRow } from './InterestedBuyerRow';
import { NearbyDealsCard } from './NearbyDealsCard';
import { PriceAdviceCard } from './PriceAdviceCard';
import { useInterestedBuyers, usePropertyStats } from './api';

const STATUS_TONE = { draft: 'neutral', pending: 'amber', active: 'mint', sold: 'ink', rejected: 'coral' } as const;

export default function SellerDashboardPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const user = useSession((s) => s.user);
  const { data: properties, isLoading } = useMyProperties();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const firstName = user?.fullName?.split(' ')[0] ?? '';
  const property = properties?.find((p) => p.id === selectedId) ?? properties?.[0];

  return (
    <Page withNav>
      <PageHeader
        title={t('dashboard.hello', { name: firstName })}
        subtitle={property ? t('dashboard.subtitle') : undefined}
        actions={
          properties?.length ? (
            <IconButton label={t('dashboard.addListing')} className="bg-white shadow-soft" onClick={() => navigate('/sell/new')}>
              <Plus className="size-5" />
            </IconButton>
          ) : undefined
        }
      />

      {isLoading ? (
        <div className="space-y-4 px-5 lg:max-w-xl">
          <Skeleton className="aspect-[16/10] rounded-[1.75rem]" />
          <div className="grid grid-cols-2 gap-3">
            {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-28 rounded-3xl" />)}
          </div>
        </div>
      ) : !property ? (
        <EmptyState
          icon={<Home className="size-8" />}
          title={t('dashboard.noListingTitle')}
          description={t('dashboard.noListingDesc')}
          action={
            <Button size="lg" onClick={() => navigate('/sell/new')} icon={<Plus className="size-5" />}>
              {t('dashboard.noListingCta')}
            </Button>
          }
        />
      ) : (
        <div className="space-y-5 px-5">
          {properties!.length > 1 && (
            <div className="-mx-5 flex gap-2 overflow-x-auto px-5 no-scrollbar">
              {properties!.map((p) => (
                <Chip key={p.id} selected={p.id === property.id} onClick={() => setSelectedId(p.id)} className="shrink-0">
                  {p.streetName} {p.houseNumber}
                </Chip>
              ))}
            </div>
          )}
          <PropertyOverview key={property.id} property={property} />
        </div>
      )}
    </Page>
  );
}

function PropertyOverview({ property }: { property: PropertyDto }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const localized = useLocalizedName();
  const isDraft = property.status === 'draft';
  const { data: stats } = usePropertyStats(property.id, !isDraft);
  const { data: interested } = useInterestedBuyers(property.id, !isDraft);

  const markSold = useMutation({
    mutationFn: () => api<PropertyDto>(`/properties/${property.id}/status`, { method: 'PATCH', body: { status: 'sold' } }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['properties', 'mine'] }),
    onError: (err) => toast.error(errorMessage(t, err)),
  });

  const pct = stats?.askingVsMarketPct;
  const marketText =
    pct == null ? null : Math.abs(pct) < 2 ? t('dashboard.askingAt') : pct > 0 ? t('dashboard.askingAbove', { pct }) : t('dashboard.askingBelow', { pct: Math.abs(pct) });

  return (
    <div className="space-y-5 lg:grid lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-start lg:gap-6 lg:space-y-0">
      <div className="space-y-5">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="relative overflow-hidden rounded-[1.75rem] bg-ink-900 shadow-lift">
        {property.images[0] ? (
          <img src={property.images[0].url} alt="" className="aspect-[16/10] w-full object-cover opacity-90" />
        ) : (
          <div className="bg-hero aspect-[16/10]" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-ink-950/90 via-ink-950/20 to-transparent" />
        <div className="absolute start-4 top-4">
          <Badge tone={STATUS_TONE[property.status]} className="shadow-soft">
            {t(`dashboard.status.${property.status}`)}
          </Badge>
        </div>
        <button
          type="button"
          onClick={() => navigate(`/sell/${property.id}/edit?step=${isDraft ? 1 : 6}`)}
          className="absolute end-4 top-4 flex size-10 items-center justify-center rounded-full bg-white/90 text-ink-900 shadow-soft backdrop-blur"
          aria-label={t('dashboard.editListing')}
        >
          <Pencil className="size-4" />
        </button>
        <div className="absolute inset-x-0 bottom-0 p-5 text-white">
          <div className="text-[1.75rem] font-black leading-none tabular">
            {formatPrice(property.askingPrice)}
            {property.dealType === 'rent' && <span className="ms-1 text-sm font-medium text-ink-200">{t('common.perMonth')}</span>}
          </div>
          <div className="mt-1.5 text-sm text-ink-100">
            {property.streetName} {property.houseNumber}, {localized(property.city)} · {formatNumber(property.rooms)} {t('common.roomsShort')} · {property.sqftBuilt} {t('common.sqm')}
          </div>
        </div>
      </motion.div>

      {isDraft && (
        <Card className="flex flex-col items-start gap-3 bg-amber-100/50">
          <p className="text-sm font-medium text-ink-800">{t('dashboard.draftNotice')}</p>
          <Button size="sm" variant="dark" onClick={() => navigate(`/sell/${property.id}/edit`)}>
            {t('dashboard.continueDraft')}
          </Button>
        </Card>
      )}
      {!isDraft && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <StatCard label={t('dashboard.views')} value={stats ? formatNumber(stats.views) : '—'} icon={<Eye className="size-4.5" />} />
            <StatCard label={t('dashboard.likes')} value={stats ? formatNumber(stats.likes) : '—'} icon={<Heart className="size-4.5" />} tone="coral" />
            <StatCard label={t('dashboard.paidLeads')} value={stats ? formatNumber(stats.paidLeads) : '—'} icon={<Wallet className="size-4.5" />} tone="mint" />
            <StatCard label={t('dashboard.matchingBuyers')} value={stats ? formatNumber(stats.matchingBuyers) : '—'} icon={<Users className="size-4.5" />} tone="amber" />
          </div>

          {stats && stats.matchingBuyers > 0 && (
            <div className="flex items-center gap-3 rounded-3xl bg-gradient-to-br from-coral-500 to-coral-600 p-4 text-white shadow-glow">
              <Sparkles className="size-6 shrink-0" />
              <p className="text-sm font-semibold">{t('dashboard.matchingBuyersDesc', { count: stats.matchingBuyers })}</p>
            </div>
          )}
        </>
      )}
      </div>

      {!isDraft && (
        <div className="space-y-5">
          {property.valuation && (
            <Card>
              <SectionTitle>{t('dashboard.marketPosition')}</SectionTitle>
              <MarketPositionBar low={property.valuation.low} high={property.valuation.high} estimate={property.valuation.estimate} asking={property.askingPrice} />
              {marketText && <p className="text-sm font-medium text-ink-700">{marketText}</p>}
            </Card>
          )}

          {stats?.priceAdvice && <PriceAdviceCard property={property} advice={stats.priceAdvice} />}

          <NearbyDealsCard propertyId={property.id} />

          {stats && (
            <Card>
              <SectionTitle>{t('dashboard.activity')}</SectionTitle>
              <ActivityChart
                data={stats.dailyViews.map((d) => ({ date: d.date, a: d.views, b: d.likes }))}
                labels={[t('dashboard.views'), t('dashboard.likes')]}
              />
              <div className="mt-2 flex justify-between text-[11px] text-ink-400" dir="ltr">
                <span>{formatDate(stats.dailyViews[0].date)}</span>
                <span>{formatDate(stats.dailyViews[stats.dailyViews.length - 1].date)}</span>
              </div>
            </Card>
          )}

          <section>
            <SectionTitle
              action={
                interested && interested.length > 3 ? (
                  <Link to={`/seller/${property.id}/interested`} className="text-sm font-semibold text-coral-600">
                    {t('dashboard.seeAll')}
                  </Link>
                ) : undefined
              }
            >
              {t('dashboard.interested')} {interested ? `(${interested.length})` : ''}
            </SectionTitle>
            {interested?.length ? (
              <ul className="space-y-2.5">
                {interested.slice(0, 3).map((b) => <InterestedBuyerRow key={b.matchId} buyer={b} />)}
              </ul>
            ) : (
              <Card className="text-center text-sm text-ink-500">{t('interested.empty')}</Card>
            )}
          </section>

          {property.status === 'active' && (
            <Button
              variant="ghost"
              block
              icon={<BadgeCheck className="size-5" />}
              loading={markSold.isPending}
              onClick={() => window.confirm(t('dashboard.markSoldConfirm')) && markSold.mutate()}
            >
              {t('dashboard.markSold')}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
