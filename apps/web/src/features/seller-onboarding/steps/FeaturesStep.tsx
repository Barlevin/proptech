import { useTranslation } from 'react-i18next';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { FINISH_BRANDS, KITCHEN_BRANDS, PROPERTY_TAGS, propertyInputSchema, type PropertyDraft } from '@proptech/shared';
import { Chip, Field, TAG_ICONS, Textarea } from '../../../design';
import { errorMessage } from '../../../lib/utils';
import { StepFooter, type StepProps } from '../shared';

const schema = propertyInputSchema.pick({ tags: true, kitchenBrand: true, brands: true, description: true });
type Values = Pick<PropertyDraft, 'tags' | 'kitchenBrand' | 'brands' | 'description'>;

const toggle = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);

export function FeaturesStep({ property, mutations, next }: StepProps) {
  const { t } = useTranslation();
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      tags: property?.tags ?? [],
      kitchenBrand: property?.kitchenBrand ?? null,
      brands: property?.brands ?? [],
      description: property?.description ?? '',
    },
  });

  const submit = form.handleSubmit(async (values) => {
    try {
      await mutations.update.mutateAsync({ ...values, description: values.description?.trim() || null });
      next();
    } catch (err) {
      toast.error(errorMessage(t, err));
    }
  });

  return (
    <form onSubmit={submit} className="space-y-7">
      <Field label={t('wizard.tags')}>
        <Controller
          control={form.control}
          name="tags"
          render={({ field }) => (
            <div className="flex flex-wrap gap-2">
              {PROPERTY_TAGS.map((tag) => {
                const Icon = TAG_ICONS[tag];
                return (
                  <Chip key={tag} selected={field.value?.includes(tag)} icon={<Icon className="size-4" />} onClick={() => field.onChange(toggle(field.value ?? [], tag))}>
                    {t(`tags.${tag}`)}
                  </Chip>
                );
              })}
            </div>
          )}
        />
      </Field>

      <Field label={t('wizard.kitchenBrand')} optional={t('common.optional')}>
        <Controller
          control={form.control}
          name="kitchenBrand"
          render={({ field }) => (
            <div className="flex flex-wrap gap-2" dir="ltr">
              {KITCHEN_BRANDS.map((b) => (
                <Chip key={b} selected={field.value === b} onClick={() => field.onChange(field.value === b ? null : b)} className="font-latin">
                  {b}
                </Chip>
              ))}
            </div>
          )}
        />
      </Field>

      <Field label={t('wizard.brands')} optional={t('common.optional')}>
        <Controller
          control={form.control}
          name="brands"
          render={({ field }) => (
            <div className="flex flex-wrap gap-2" dir="ltr">
              {FINISH_BRANDS.map((b) => (
                <Chip key={b} selected={field.value?.includes(b)} onClick={() => field.onChange(toggle(field.value ?? [], b))} className="font-latin">
                  {b}
                </Chip>
              ))}
            </div>
          )}
        />
      </Field>

      <Field label={t('wizard.description')} optional={t('common.optional')} htmlFor="description">
        <Textarea id="description" maxLength={2000} placeholder={t('wizard.descriptionPlaceholder')} {...form.register('description')} />
      </Field>

      <StepFooter loading={form.formState.isSubmitting} />
    </form>
  );
}
