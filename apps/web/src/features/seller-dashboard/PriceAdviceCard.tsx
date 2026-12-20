import { useTranslation } from 'react-i18next';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ArrowDownRight, ArrowUpRight, Lightbulb } from 'lucide-react';
import type { PriceAdviceDto, PropertyDto } from '@proptech/shared';
import { Button, Card, SectionTitle } from '../../design';
import { api } from '../../lib/api';
import { formatPrice } from '../../lib/format';
import { errorMessage } from '../../lib/utils';

export function PriceAdviceCard({ property, advice }: { property: PropertyDto; advice: PriceAdviceDto }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  const apply = useMutation({
    mutationFn: () =>
      api<PropertyDto>(`/properties/${property.id}`, { method: 'PATCH', body: { askingPrice: advice.suggestedPrice } }),
    onSuccess: () => {
      toast.success(t('dashboard.priceAdvice.applied'));
      void queryClient.invalidateQueries({ queryKey: ['properties', 'mine'] });
      void queryClient.invalidateQueries({ queryKey: ['property', property.id, 'stats'] });
    },
    onError: (err) => toast.error(errorMessage(t, err)),
  });

  const Icon = advice.action === 'reduce' ? ArrowDownRight : advice.action === 'raise' ? ArrowUpRight : Lightbulb;
  const pct = Math.abs(advice.deltaPct);

  return (
    <Card>
      <SectionTitle>{t('dashboard.priceAdvice.title')}</SectionTitle>
      <div className="flex items-start gap-3">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-600">
          <Icon className="size-5" />
        </div>
        <div className="min-w-0 space-y-1">
          <p className="text-sm font-bold text-ink-900">
            <bdi>
              {t(`dashboard.priceAdvice.action.${advice.action}`, {
                price: formatPrice(advice.suggestedPrice),
                pct: advice.action === 'reduce' ? `-${pct}` : pct,
              })}
            </bdi>
          </p>
          <p className="text-sm text-ink-600">{t(`dashboard.priceAdvice.reason.${advice.reason}`)}</p>
        </div>
      </div>
      {advice.action !== 'hold' && (
        <Button size="sm" variant="dark" className="mt-4" loading={apply.isPending} onClick={() => apply.mutate()}>
          {t('dashboard.priceAdvice.apply')}
        </Button>
      )}
    </Card>
  );
}
