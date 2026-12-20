import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion } from 'framer-motion';
import { BarChart3, ChevronDown, Sparkles } from 'lucide-react';
import type { ValuationResult } from '@proptech/shared';
import { Badge } from '../../design';
import { formatDate, formatNumber, formatPrice } from '../../lib/format';
import { cn } from '../../lib/utils';
import { MarketPositionBar } from './MarketPositionBar';
import { useCountUp } from './useCountUp';

export function ValuationLoading() {
  const { t } = useTranslation();
  return (
    <div className="bg-hero overflow-hidden rounded-[1.75rem] p-6 text-white">
      <div className="flex items-center gap-2 text-sm font-semibold text-coral-200">
        <Sparkles className="size-4" />
        {t('wizard.valuationTitle')}
      </div>
      <div className="mt-6 flex h-20 items-end justify-center gap-1.5" aria-hidden>
        {Array.from({ length: 14 }, (_, i) => (
          <motion.span
            key={i}
            className="w-2.5 rounded-full bg-gradient-to-t from-coral-600 to-coral-300"
            animate={{ height: ['20%', `${30 + ((i * 37) % 70)}%`, '20%'] }}
            transition={{ duration: 1.1, repeat: Infinity, delay: i * 0.06 }}
          />
        ))}
      </div>
      <p className="mt-5 text-center text-sm text-ink-200">{t('wizard.estimating')}</p>
    </div>
  );
}

export function ValuationCard({ valuation, asking }: { valuation: ValuationResult; asking?: number | null }) {
  const { t } = useTranslation();
  const [showComps, setShowComps] = useState(false);
  const animated = useCountUp(valuation.estimate);
  const isRent = valuation.dealType === 'rent';
  const tone = { high: 'mint', medium: 'amber', low: 'coral' } as const;

  return (
    <div className="overflow-hidden rounded-[1.75rem] bg-white shadow-lift">
      <div className="bg-hero p-6 text-white">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 text-sm font-semibold text-coral-200">
            <Sparkles className="size-4" />
            {t('wizard.valuationTitle')}
          </span>
          <Badge tone="glass">{t(`wizard.confidence.${valuation.confidence}`)}</Badge>
        </div>
        <div className="mt-5 text-sm text-ink-200">{t('wizard.estimate')}</div>
        <div className="mt-1 flex items-baseline gap-2">
          <span className="tabular text-[2.6rem] font-black leading-none tracking-tight">{formatPrice(Math.round(animated))}</span>
          {isRent && <span className="text-ink-200">{t('common.perMonth')}</span>}
        </div>
        <div className="mt-2 text-sm text-ink-300">
          {t('wizard.pricePerSqm', { value: formatNumber(valuation.pricePerSqm) })} ·{' '}
          {t('wizard.basedOn', { n: valuation.comparablesCount })}
        </div>
        {valuation.scope && <div className="mt-1 text-xs text-ink-300">{t(`wizard.scope.${valuation.scope}`)}</div>}
      </div>

      <div className="px-5 pb-5">
        <MarketPositionBar low={valuation.low} high={valuation.high} estimate={valuation.estimate} asking={asking} />

        {valuation.adjustments.length > 0 && (
          <div className="mb-4">
            <div className="mb-2 text-xs font-semibold text-ink-500">{t('wizard.adjustments.title')}</div>
            <div className="flex flex-wrap gap-2">
              {valuation.adjustments.map((a) => (
                <Badge key={a.key} tone={a.pct >= 0 ? 'mint' : 'coral'}>
                  <bdi dir="ltr">{a.pct > 0 ? `+${a.pct}%` : `${a.pct}%`}</bdi> {t(`wizard.adjustments.${a.key}`)}
                </Badge>
              ))}
            </div>
          </div>
        )}

        {valuation.comparables.length > 0 && (
          <div className="rounded-2xl bg-ink-50/70">
            <button
              type="button"
              onClick={() => setShowComps((s) => !s)}
              className="flex w-full items-center justify-between px-4 py-3 text-sm font-semibold text-ink-700"
              aria-expanded={showComps}
            >
              <span className="flex items-center gap-2">
                <BarChart3 className="size-4" />
                {t('wizard.comparables')}
              </span>
              <ChevronDown className={cn('size-4 transition-transform', showComps && 'rotate-180')} />
            </button>
            <AnimatePresence initial={false}>
              {showComps && (
                <motion.ul
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden px-4"
                >
                  {valuation.comparables.map((c, i) => (
                    <li key={i} className="flex items-center justify-between border-t border-line py-2.5 text-sm">
                      <div>
                        <div className="font-semibold text-ink-800">{c.street}</div>
                        <div className="text-xs text-ink-500">
                          {formatNumber(c.rooms)} {t('common.roomsShort')} · {c.sqft} {t('common.sqm')} · {formatDate(c.dealDate, { month: 'short', year: 'numeric' })}
                          {c.distanceM != null && <> · {t('dashboard.nearbyDeals.away', { m: formatNumber(c.distanceM) })}</>}
                        </div>
                      </div>
                      <div className="tabular font-bold">{formatPrice(c.dealPrice, { compact: true })}</div>
                    </li>
                  ))}
                </motion.ul>
              )}
            </AnimatePresence>
          </div>
        )}
      </div>
    </div>
  );
}
