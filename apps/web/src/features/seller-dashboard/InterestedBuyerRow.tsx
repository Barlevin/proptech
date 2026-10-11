import { useTranslation } from 'react-i18next';
import { Lock, MessageCircle, Phone } from 'lucide-react';
import type { InterestedBuyerDto } from '@proptech/shared';
import { Avatar, Badge } from '../../design';
import { formatDate, formatPrice, whatsappLink } from '../../lib/format';

export function InterestedBuyerRow({ buyer }: { buyer: InterestedBuyerDto }) {
  const { t } = useTranslation();
  const budget =
    buyer.budget && (buyer.budget.min != null || buyer.budget.max != null)
      ? `${formatPrice(buyer.budget.min ?? 0, { compact: true })}–${formatPrice(buyer.budget.max, { compact: true })}`
      : null;

  return (
    <li className="flex items-center gap-3 rounded-3xl border border-line/70 bg-white p-3.5 shadow-soft">
      <Avatar name={buyer.displayName} className={buyer.paidAccess ? '' : 'from-ink-300 to-ink-500'} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="truncate font-bold">{buyer.displayName}</span>
          {!buyer.paidAccess && (
            <Badge icon={<Lock className="size-3" />} className="shrink-0 whitespace-nowrap">
              {t('interested.waiting')}
            </Badge>
          )}
        </div>
        <div className="mt-0.5 truncate text-xs text-ink-500">
          {budget && <bdi>{t('interested.budget', { range: budget })} · </bdi>}
          {t('interested.likedOn', { date: formatDate(buyer.createdAt) })}
        </div>
      </div>
      {buyer.paidAccess && buyer.phone && (
        <div className="flex gap-1.5">
          <a href={`tel:${buyer.phone}`} aria-label={t('interested.call')} className="flex size-10 items-center justify-center rounded-full bg-ink-900 text-white">
            <Phone className="size-4" />
          </a>
          <a
            href={whatsappLink(buyer.phone, '')}
            target="_blank"
            rel="noreferrer"
            aria-label={t('interested.whatsapp')}
            className="flex size-10 items-center justify-center rounded-full bg-mint-500 text-white"
          >
            <MessageCircle className="size-4" />
          </a>
        </div>
      )}
    </li>
  );
}
