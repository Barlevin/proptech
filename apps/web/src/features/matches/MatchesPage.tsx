import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Heart, Lock, Unlock } from 'lucide-react';
import { Badge, Button, EmptyState, Page, PageHeader, Skeleton } from '../../design';
import { formatDate, formatNumber, formatPrice } from '../../lib/format';
import { useLocalizedName } from '../../lib/queries';
import { errorMessage } from '../../lib/utils';
import { useMatches } from './api';

export default function MatchesPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const localized = useLocalizedName();
  const matches = useMatches();
  const Chevron = i18n.dir() === 'rtl' ? ChevronLeft : ChevronRight;

  return (
    <Page withNav>
      <PageHeader title={t('matches.title')} subtitle={t('matches.subtitle')} />
      <div className="px-5">
        {matches.isPending && (
          <div className="space-y-3 lg:grid lg:grid-cols-2 lg:gap-4 lg:space-y-0">
            {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-24 rounded-3xl" />)}
          </div>
        )}

        {matches.isError && (
          <EmptyState
            icon={<Heart className="size-7" />}
            title={t('common.somethingWrong')}
            description={errorMessage(t, matches.error)}
            action={<Button onClick={() => void matches.refetch()}>{t('common.retry')}</Button>}
          />
        )}

        {matches.data?.length === 0 && (
          <EmptyState
            icon={<Heart className="size-7" />}
            title={t('matches.emptyTitle')}
            description={t('matches.emptyDesc')}
            action={<Button onClick={() => navigate('/discover')}>{t('matches.startSwiping')}</Button>}
          />
        )}

        <div className="space-y-3 lg:grid lg:grid-cols-2 lg:gap-4 lg:space-y-0">
        {matches.data?.map((m, i) => (
          <motion.div key={m.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 8) * 0.04 }}>
            <Link
              to={`/matches/${m.id}`}
              className="flex items-center gap-3 rounded-3xl bg-white p-3 shadow-soft transition hover:shadow-lift active:scale-[0.99]"
            >
              <div className="relative size-20 shrink-0 overflow-hidden rounded-2xl bg-ink-100">
                {m.property.images[0] && <img src={m.property.images[0]} alt="" loading="lazy" className="size-full object-cover" />}
                {!m.paidAccess && (
                  <span className="absolute inset-0 flex items-center justify-center bg-ink-950/35">
                    <Lock className="size-5 text-white" />
                  </span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="truncate font-bold">
                    {m.property.streetName}, {localized(m.property.city)}
                  </p>
                </div>
                <p className="mt-0.5 text-sm text-ink-500">
                  {formatNumber(m.property.rooms)} {t('common.roomsShort')} · {m.property.sqftBuilt} {t('common.sqm')} ·{' '}
                  <span className="font-semibold text-ink-800 tabular">{formatPrice(m.property.askingPrice, { compact: true })}</span>
                </p>
                <div className="mt-2 flex items-center gap-2">
                  {m.paidAccess ? (
                    <Badge tone="mint" icon={<Unlock className="size-3" />}>
                      {t('matches.unlocked')}
                    </Badge>
                  ) : (
                    <Badge tone="coral" icon={<Lock className="size-3" />}>
                      {t('matches.locked')}
                    </Badge>
                  )}
                  <span className="text-xs text-ink-400">{t('matches.matchedOn', { date: formatDate(m.createdAt) })}</span>
                </div>
              </div>
              <Chevron className="size-5 shrink-0 text-ink-300" />
            </Link>
          </motion.div>
        ))}
        </div>
      </div>
    </Page>
  );
}
