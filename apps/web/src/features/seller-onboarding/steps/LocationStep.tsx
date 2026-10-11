import { useTranslation } from 'react-i18next';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { propertyInputSchema } from '@proptech/shared';
import { Chip, Field, Input, NumberInput, Segmented } from '../../../design';
import { useCities, useLocalizedName } from '../../../lib/queries';
import { errorMessage } from '../../../lib/utils';
import { StreetAutocomplete } from '../StreetAutocomplete';
import { StepFooter, fieldError, type LocationDraft, type StepProps } from '../shared';

const schema = propertyInputSchema.pick({
  dealType: true,
  cityId: true,
  streetId: true,
  streetName: true,
  houseNumber: true,
  floor: true,
  totalFloors: true,
});

export function LocationStep({ property, mutations, next, locationDraft, setLocationDraft }: StepProps) {
  const { t } = useTranslation();
  const { data: cities = [] } = useCities();
  const localized = useLocalizedName();

  const source = property ?? locationDraft;
  const form = useForm<LocationDraft>({
    resolver: zodResolver(schema),
    defaultValues: {
      dealType: source?.dealType ?? 'sale',
      cityId: source?.cityId,
      streetId: source?.streetId ?? null,
      streetName: source?.streetName ?? '',
      houseNumber: source?.houseNumber ?? '',
      floor: source?.floor ?? null,
      totalFloors: source?.totalFloors ?? null,
    },
  });
  const { errors } = form.formState;
  const cityId = form.watch('cityId');

  const submit = form.handleSubmit(async (values) => {
    if (!property) {
      setLocationDraft(values);
      next();
      return;
    }
    try {
      await mutations.update.mutateAsync(values);
      next();
    } catch (err) {
      toast.error(errorMessage(t, err));
    }
  });

  return (
    <form onSubmit={submit} className="space-y-6">
      <Field label={t('wizard.dealType')}>
        <Controller
          control={form.control}
          name="dealType"
          render={({ field }) => (
            <Segmented
              value={field.value ?? 'sale'}
              onChange={field.onChange}
              options={[
                { value: 'sale', label: t('common.sale') },
                { value: 'rent', label: t('common.rent') },
              ]}
            />
          )}
        />
      </Field>

      <Field label={t('wizard.city')} error={fieldError(t, errors.cityId)}>
        <Controller
          control={form.control}
          name="cityId"
          render={({ field }) => (
            <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 no-scrollbar">
              {cities.map((c) => (
                <Chip
                  key={c.id}
                  selected={field.value === c.id}
                  className="shrink-0"
                  onClick={() => {
                    if (field.value !== c.id) form.setValue('streetName', '');
                    field.onChange(c.id);
                  }}
                >
                  {localized(c)}
                </Chip>
              ))}
            </div>
          )}
        />
      </Field>

      <div className="grid grid-cols-[1fr_6.5rem] gap-3">
        <Field label={t('wizard.street')} error={fieldError(t, errors.streetName)}>
          <Controller
            control={form.control}
            name="streetName"
            render={({ field }) => (
              <StreetAutocomplete
                key={cityId}
                cityId={cityId}
                invalid={Boolean(errors.streetName)}
                value={{ streetId: form.getValues('streetId') ?? null, streetName: field.value ?? '' }}
                onChange={(v) => {
                  form.setValue('streetId', v.streetId);
                  field.onChange(v.streetName);
                }}
              />
            )}
          />
        </Field>
        <Field label={t('wizard.houseNumber')} error={fieldError(t, errors.houseNumber)}>
          <Input inputMode="numeric" dir="ltr" className="text-center" invalid={Boolean(errors.houseNumber)} {...form.register('houseNumber')} />
        </Field>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Field label={t('wizard.floor')} optional={t('common.optional')} error={fieldError(t, errors.floor)}>
          <Controller control={form.control} name="floor" render={({ field }) => <NumberInput value={field.value} onChange={field.onChange} />} />
        </Field>
        <Field label={t('wizard.totalFloors')} optional={t('common.optional')} error={fieldError(t, errors.totalFloors)}>
          <Controller control={form.control} name="totalFloors" render={({ field }) => <NumberInput value={field.value} onChange={field.onChange} />} />
        </Field>
      </div>

      <StepFooter loading={form.formState.isSubmitting} />
    </form>
  );
}
