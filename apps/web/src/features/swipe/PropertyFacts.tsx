import { useTranslation } from 'react-i18next';
import { BedDouble, Building2, CalendarClock, Hammer, Ruler } from 'lucide-react';
import type { FeedCard } from '@proptech/shared';
import { Badge, TAG_ICONS } from '../../design';
import { formatNumber, formatPrice } from '../../lib/format';
import { MarketPositionBar } from '../valuation/MarketPositionBar';

export function floorLabel(t: (k: string, o?: Record<string, unknown>) => string, floor: number | null, total: number | null) {
  if (floor == null) return null;
  if (floor === 0) return t('common.groundFloor');
  return total ? t('common.floorOf', { floor, total }) : `${t('common.floor')} ${floor}`;
}

/** Full property details used in the swipe "info" sheet and on the match pages. */
export function PropertyFacts({ card }: { card: FeedCard }) {
  const { t } = useTranslation();
  const facts = [
    { icon: BedDouble, label: `${formatNumber(card.rooms)} ${t('common.rooms')}` },
    { icon: Ruler, label: `${card.sqftBuilt} ${t('common.sqm')}` },
    { icon: Building2, label: floorLabel(t, card.floor, card.totalFloors) },
    { icon: CalendarClock, label: card.buildYear ? t('common.builtIn', { year: card.buildYear }) : null },
    { icon: Hammer, label: card.renovationYear ? t('common.renovatedIn', { year: card.renovationYear }) : null },
  ].filter((f) => f.label);

  const showMarket = card.marketEstimate != null;
  const spread = card.marketEstimate ? card.marketEstimate * 0.06 : 0;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-2">
        {facts.map(({ icon: Icon, label }) => (
          <div key={label} className="flex items-center gap-2.5 rounded-2xl bg-ink-50 px-3 py-2.5 text-sm font-semibold text-ink-800">
            <Icon className="size-4 text-ink-500" />
            {label}
          </div>
        ))}
      </div>

      {card.description && <p className="leading-relaxed text-ink-700">{card.description}</p>}

      {card.tags.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {card.tags.map((tag) => {
            const Icon = TAG_ICONS[tag];
            return (
              <Badge key={tag} icon={<Icon className="size-3.5" />} className="px-3 py-1.5 text-[13px]">
                {t(`tags.${tag}`)}
              </Badge>
            );
          })}
        </div>
      )}

      {(card.kitchenBrand || card.brands.length > 0) && (
        <div className="flex flex-wrap gap-1.5" dir="ltr">
          {[card.kitchenBrand, ...card.brands].filter(Boolean).map((b) => (
            <Badge key={b} tone="ink" className="font-latin">
              {b}
            </Badge>
          ))}
        </div>
      )}

      {showMarket && (
        <div className="rounded-3xl border border-line p-4">
          <div className="flex items-center justify-between text-sm">
            <span className="font-semibold text-ink-700">{t('discover.marketEstimate')}</span>
            <span className="font-bold tabular">{formatPrice(card.marketEstimate)}</span>
          </div>
          <MarketPositionBar low={card.marketEstimate! - spread} high={card.marketEstimate! + spread} estimate={card.marketEstimate!} asking={card.askingPrice} askingLabel={t('discover.asking')} />
        </div>
      )}
    </div>
  );
}
