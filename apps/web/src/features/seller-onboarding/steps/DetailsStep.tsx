import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { ROOM_OPTIONS, propertyInputSchema, type PropertyDraft } from '@proptech/shared';
import { Chip, Field, NumberInput, Switch } from '../../../design';
import { formatNumber } from '../../../lib/format';
import { errorMessage } from '../../../lib/utils';
import { StepFooter, fieldError, type StepProps } from '../shared';

const schema = propertyInputSchema
  .pick({ rooms: true, sqftBuilt: true, sqftLot: true, basementSqft: true, buildYear: true, renovationYear: true })
  .refine((v) => v.renovationYear == null || v.buildYear == null || v.renovationYear >= v.buildYear, {
    path: ['renovationYear'],
    message: 'validation_error',
  });
type Values = Pick<PropertyDraft, 'rooms' | 'sqftBuilt' | 'sqftLot' | 'basementSqft' | 'buildYear' | 'renovationYear'>;

export function DetailsStep({ property, mutations, next, locationDraft, onCreated }: StepProps) {
  const { t } = useTranslation();
  const [hasLot, setHasLot] = useState(Boolean(property?.sqftLot));
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      rooms: property?.rooms,
      sqftBuilt: property?.sqftBuilt,
      sqftLot: property?.sqftLot ?? null,
      basementSqft: property?.basementSqft ?? null,
      buildYear: property?.buildYear ?? null,
      renovationYear: property?.renovationYear ?? null,
    },
  });
  const { errors } = form.formState;

  const submit = form.handleSubmit(async (values) => {
    const body = { ...values, sqftLot: hasLot ? values.sqftLot : null };
    try {
      if (property) {
        await mutations.update.mutateAsync(body);
        next();
      } else {
        onCreated(await mutations.create.mutateAsync({ ...locationDraft, ...body }));
      }
    } catch (err) {
      toast.error(errorMessage(t, err));
    }
  });

  const numberField = (name: keyof Values, label: string, optional = true, adornment?: string) => (
    <Field label={label} optional={optional ? t('common.optional') : undefined} error={fieldError(t, errors[name])}>
      <Controller
        control={form.control}
        name={name}
        render={({ field }) => (
          <NumberInput value={field.value} onChange={field.onChange} adornment={adornment} invalid={Boolean(errors[name])} />
        )}
      />
    </Field>
  );

  return (
    <form onSubmit={submit} className="space-y-6">
      <Field label={t('wizard.rooms')} error={fieldError(t, errors.rooms)}>
        <Controller
          control={form.control}
          name="rooms"
          render={({ field }) => (
            <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 no-scrollbar">
              {ROOM_OPTIONS.map((r) => (
                <Chip key={r} selected={field.value === r} onClick={() => field.onChange(r)} className="min-w-12 shrink-0 justify-center tabular">
                  {formatNumber(r)}
                </Chip>
              ))}
            </div>
          )}
        />
      </Field>

      {numberField('sqftBuilt', t('wizard.sqftBuilt'), false, t('common.sqm'))}

      <div className="rounded-3xl border border-line bg-white p-4">
        <Switch checked={hasLot} onCheckedChange={setHasLot} label={t('wizard.hasLot')} />
        {hasLot && <div className="mt-3">{numberField('sqftLot', t('wizard.sqftLot'), true, t('common.sqm'))}</div>}
      </div>

      {numberField('basementSqft', t('wizard.basement'), true, t('common.sqm'))}

      <div className="grid grid-cols-2 gap-3">
        {numberField('buildYear', t('wizard.buildYear'))}
        {numberField('renovationYear', t('wizard.renovationYear'))}
      </div>

      <StepFooter loading={form.formState.isSubmitting} />
    </form>
  );
}
