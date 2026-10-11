import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { Briefcase, Info, User, Wand2 } from 'lucide-react';
import { BUSINESS_MODELS, type ValuationResult } from '@proptech/shared';
import { Field, NumberInput, OptionCard } from '../../../design';
import { cn, errorMessage } from '../../../lib/utils';
import { ValuationCard, ValuationLoading } from '../../valuation/ValuationCard';
import { pctVsMarket } from '../../valuation/MarketPositionBar';
import { StepFooter, fieldError, type StepProps } from '../shared';

const schema = z.object({
  askingPrice: z.number({ invalid_type_error: 'Required', required_error: 'Required' }).int().min(1000),
  businessModel: z.enum(BUSINESS_MODELS),
});
type Values = z.infer<typeof schema>;

/** Keeps the loading animation on screen long enough to read as "analysis" rather than a flicker. */
const MIN_ANALYSIS_MS = 1400;

export function PriceStep({ property, mutations, next }: StepProps) {
  const { t } = useTranslation();
  const [valuation, setValuation] = useState<ValuationResult | null | undefined>(undefined);

  useEffect(() => {
    if (!property) return;
    const started = Date.now();
    mutations.valuate
      .mutateAsync()
      .then(async ({ valuation: v }) => {
        await new Promise((r) => setTimeout(r, Math.max(0, MIN_ANALYSIS_MS - (Date.now() - started))));
        setValuation(v);
      })
      .catch(() => setValuation(null));
    // Re-run only when the listing changes, not on every mutation object identity change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [property?.id]);

  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      askingPrice: property?.askingPrice ?? (undefined as unknown as number),
      businessModel: property?.businessModel ?? 'diy',
    },
  });
  const asking = form.watch('askingPrice');
  const { errors } = form.formState;

  const submit = form.handleSubmit(async (values) => {
    try {
      await mutations.update.mutateAsync(values);
      next();
    } catch (err) {
      toast.error(errorMessage(t, err));
    }
  });

  const pct = valuation && asking ? pctVsMarket(asking, valuation.estimate) : null;
  const position = pct == null ? null : Math.abs(pct) < 2 ? 'at' : pct < 0 ? 'below' : 'above';

  return (
    <form onSubmit={submit} className="space-y-6">
      {valuation === undefined ? (
        <ValuationLoading />
      ) : valuation ? (
        <ValuationCard valuation={valuation} asking={asking} />
      ) : (
        <div className="flex items-center gap-3 rounded-3xl bg-ink-50 p-4 text-sm text-ink-600">
          <Info className="size-5 shrink-0" />
          {t('wizard.noValuation')}
        </div>
      )}

      <Field
        label={t('wizard.askingPrice')}
        error={fieldError(t, errors.askingPrice)}
        hint={
          position && (
            <span className={cn('font-semibold', position === 'above' ? 'text-amber-600' : position === 'below' ? 'text-mint-600' : 'text-ink-700')}>
              {t(`wizard.vsMarket.${position}`, { pct: Math.abs(pct!) })}
            </span>
          )
        }
      >
        <div className="flex gap-2">
          <div className="flex-1">
            <Controller
              control={form.control}
              name="askingPrice"
              render={({ field }) => (
                <NumberInput value={field.value} onChange={(v) => field.onChange(v ?? undefined)} adornment="₪" invalid={Boolean(errors.askingPrice)} className="h-14 text-lg font-bold" />
              )}
            />
          </div>
          {valuation && (
            <button
              type="button"
              onClick={() => form.setValue('askingPrice', valuation.estimate, { shouldValidate: true })}
              className="flex h-13 shrink-0 items-center gap-1.5 self-start rounded-2xl bg-ink-900 px-3.5 text-sm font-semibold text-white"
            >
              <Wand2 className="size-4" />
              {t('wizard.useEstimate')}
            </button>
          )}
        </div>
      </Field>

      <Field label={t('wizard.businessModel')}>
        <Controller
          control={form.control}
          name="businessModel"
          render={({ field }) => (
            <div className="space-y-3">
              <OptionCard selected={field.value === 'diy'} onClick={() => field.onChange('diy')} icon={<User className="size-5" />} title={t('wizard.diy')} description={t('wizard.diyDesc')} />
              <OptionCard selected={field.value === 'brokerage'} onClick={() => field.onChange('brokerage')} icon={<Briefcase className="size-5" />} title={t('wizard.brokerage')} description={t('wizard.brokerageDesc')} />
            </div>
          )}
        />
      </Field>

      <StepFooter loading={form.formState.isSubmitting} />
    </form>
  );
}
