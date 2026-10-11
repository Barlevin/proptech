import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { formatPrice } from '../../lib/format';
import { cn } from '../../lib/utils';

/** Market range (low–high) with the estimate and, optionally, the asking price marked on it. */
export function MarketPositionBar({
  low,
  high,
  estimate,
  asking,
  askingLabel,
}: {
  low: number;
  high: number;
  estimate: number;
  asking?: number | null;
  askingLabel?: string;
}) {
  const { t } = useTranslation();
  const span = high - low;
  const min = low - span * 0.6;
  const max = high + span * 0.6;
  const pos = (v: number) => Math.min(100, Math.max(0, ((v - min) / (max - min)) * 100));

  const askingTone =
    asking == null ? '' : asking > high ? 'bg-amber-500' : asking < low ? 'bg-mint-500' : 'bg-ink-900';

  return (
    <div className="pt-9 pb-9">
      <div className="relative h-3 rounded-full bg-gradient-to-r from-mint-100 via-ink-100 to-amber-100" dir="ltr">
        <motion.div
          className="absolute inset-y-0 rounded-full bg-gradient-to-r from-coral-400 to-coral-600"
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
          style={{ left: `${pos(low)}%`, width: `${pos(high) - pos(low)}%`, transformOrigin: 'center' }}
        />
        <div className="absolute top-1/2 size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-white bg-coral-600 shadow-soft" style={{ left: `${pos(estimate)}%` }} />
        {asking != null && (
          <motion.div
            className="absolute -top-9 flex -translate-x-1/2 flex-col items-center"
            initial={{ left: `${pos(estimate)}%`, opacity: 0 }}
            animate={{ left: `${pos(asking)}%`, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 120, damping: 18, delay: 0.3 }}
          >
            <span className={cn('whitespace-nowrap rounded-lg px-2 py-0.5 text-[11px] font-bold text-white', askingTone)}>
              {askingLabel ?? t('dashboard.yourPrice')}
            </span>
            <span className={cn('mt-0.5 h-5 w-0.5 rounded-full', askingTone)} />
          </motion.div>
        )}
        <span className="absolute top-5 -translate-x-1/2 text-[11px] font-semibold text-ink-500 tabular" style={{ left: `${pos(low)}%` }}>
          {formatPrice(low, { compact: true })}
        </span>
        <span className="absolute top-5 -translate-x-1/2 text-[11px] font-semibold text-ink-500 tabular" style={{ left: `${pos(high)}%` }}>
          {formatPrice(high, { compact: true })}
        </span>
      </div>
    </div>
  );
}

export function pctVsMarket(asking: number, estimate: number) {
  return Math.round(((asking - estimate) / estimate) * 1000) / 10;
}
