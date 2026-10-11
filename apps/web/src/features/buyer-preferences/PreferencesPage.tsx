import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Sparkles } from 'lucide-react';
import { PROPERTY_TAGS, buyerPreferencesSchema, type BuyerPreferencesInput } from '@proptech/shared';
import { ActionBar, Button, Card, Chip, Field, Page, PageHeader, RangeSlider, Segmented, Skeleton, Switch, TAG_ICONS } from '../../design';
import { api } from '../../lib/api';
import { formatPrice } from '../../lib/format';
import { useCities, useLocalizedName } from '../../lib/queries';
import { errorMessage } from '../../lib/utils';
import { useSession } from '../../stores/session';

const PRICE = {
  sale: { min: 500_000, max: 15_000_000, step: 50_000, default: [1_500_000, 5_000_000] },
  rent: { min: 2_000, max: 30_000, step: 250, default: [4_000, 10_000] },
} as const;
const ROOMS = [null, 2, 3, 4, 5] as const;
const SQM = [null, 50, 70, 90, 120] as const;

export function usePreferences() {
  return useQuery({ queryKey: ['preferences'], queryFn: () => api<BuyerPreferencesInput | null>('/preferences') });
}

export default function PreferencesPage() {
  const { data, isLoading } = usePreferences();
  return (
    <Page width="narrow" className="pb-[calc(env(safe-area-inset-bottom)+11rem)] lg:pb-32">
      {isLoading ? (
        <div className="space-y-4 px-5 pt-20">
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-28 rounded-3xl" />)}
        </div>
      ) : (
        <PreferencesForm initial={data ?? null} />
      )}
    </Page>
  );
}

function PreferencesForm({ initial }: { initial: BuyerPreferencesInput | null }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: cities = [] } = useCities();
  const localized = useLocalizedName();

  const form = useForm<BuyerPreferencesInput>({
    resolver: zodResolver(buyerPreferencesSchema),
    defaultValues: initial ?? {
      dealType: 'sale',
      cityId: undefined as unknown as number,
      minPrice: PRICE.sale.default[0],
      maxPrice: PRICE.sale.default[1],
      minRooms: 3,
      minSqft: null,
      radiusKm: null,
      requiredTags: [],
    },
  });
  const dealType = form.watch('dealType');
  const range = PRICE[dealType];
  const [minPrice, maxPrice, radiusKm] = form.watch(['minPrice', 'maxPrice', 'radiusKm']);

  useEffect(() => {
    if (!cities.length || form.getValues('cityId')) return;
    form.setValue('cityId', cities[0].id);
  }, [cities, form]);

  const submit = form.handleSubmit(async (values) => {
    try {
      await api('/preferences', { method: 'PUT', body: values });
      useSession.setState((s) => (s.user ? { user: { ...s.user, hasPreferences: true } } : s));
      await queryClient.invalidateQueries({ queryKey: ['preferences'] });
      queryClient.removeQueries({ queryKey: ['feed'] });
      toast.success(t('prefs.saved'));
      navigate('/discover');
    } catch (err) {
      toast.error(errorMessage(t, err));
    }
  });

  const sliderValue = [minPrice ?? range.min, maxPrice ?? range.max];
  const priceLabel = `${formatPrice(sliderValue[0], { compact: true })} – ${formatPrice(sliderValue[1], { compact: true })}${maxPrice == null ? '+' : ''}`;

  return (
    <form onSubmit={submit}>
      <PageHeader title={t('prefs.title')} subtitle={t('prefs.subtitle')} />
      <div className="space-y-4 px-5">
        <Card className="space-y-5">
          <Field label={t('prefs.dealType')}>
            <Controller
              control={form.control}
              name="dealType"
              render={({ field }) => (
                <Segmented
                  value={field.value}
                  onChange={(v) => {
                    field.onChange(v);
                    form.setValue('minPrice', PRICE[v].default[0]);
                    form.setValue('maxPrice', PRICE[v].default[1]);
                  }}
                  options={[
                    { value: 'sale', label: t('prefs.buy') },
                    { value: 'rent', label: t('prefs.rentIt') },
                  ]}
                />
              )}
            />
          </Field>

          <Field label={t('prefs.city')}>
            <Controller
              control={form.control}
              name="cityId"
              render={({ field }) => (
                <div className="flex flex-wrap gap-2">
                  {cities.map((c) => (
                    <Chip key={c.id} selected={field.value === c.id} onClick={() => field.onChange(c.id)}>
                      {localized(c)}
                    </Chip>
                  ))}
                </div>
              )}
            />
          </Field>

          <div>
            <Switch
              checked={radiusKm != null}
              onCheckedChange={(on) => form.setValue('radiusKm', on ? 5 : null)}
              label={t('prefs.radiusToggle')}
            />
            {radiusKm != null && (
              <div className="mt-2">
                <div className="text-sm font-semibold text-coral-600">{t('prefs.radius', { km: radiusKm })}</div>
                <RangeSlider value={[radiusKm]} min={1} max={30} step={1} onChange={([v]) => form.setValue('radiusKm', v)} />
              </div>
            )}
          </div>
        </Card>

        <Card>
          <div className="mb-1 flex items-baseline justify-between">
            <span className="text-sm font-semibold text-ink-800">{t('prefs.priceRange')}</span>
            <span className="tabular text-lg font-extrabold text-ink-900">{priceLabel}</span>
          </div>
          <RangeSlider
            value={sliderValue}
            min={range.min}
            max={range.max}
            step={range.step}
            labels={['min', 'max']}
            onChange={([lo, hi]) => {
              form.setValue('minPrice', lo <= range.min ? null : lo);
              form.setValue('maxPrice', hi >= range.max ? null : hi);
            }}
          />
        </Card>

        <Card className="space-y-5">
          <Field label={t('prefs.minRooms')}>
            <Controller
              control={form.control}
              name="minRooms"
              render={({ field }) => (
                <div className="flex gap-2">
                  {ROOMS.map((r) => (
                    <Chip key={String(r)} selected={(field.value ?? null) === r} onClick={() => field.onChange(r)} className="flex-1 justify-center px-0">
                      {r == null ? t('common.any') : `${r}+`}
                    </Chip>
                  ))}
                </div>
              )}
            />
          </Field>
          <Field label={t('prefs.minSqm')}>
            <Controller
              control={form.control}
              name="minSqft"
              render={({ field }) => (
                <div className="flex gap-2">
                  {SQM.map((s) => (
                    <Chip key={String(s)} selected={(field.value ?? null) === s} onClick={() => field.onChange(s)} className="flex-1 justify-center px-0">
                      {s == null ? t('common.any') : `${s}+`}
                    </Chip>
                  ))}
                </div>
              )}
            />
          </Field>
        </Card>

        <Card>
          <Field label={t('prefs.mustHaves')}>
            <Controller
              control={form.control}
              name="requiredTags"
              render={({ field }) => (
                <div className="flex flex-wrap gap-2">
                  {PROPERTY_TAGS.map((tag) => {
                    const Icon = TAG_ICONS[tag];
                    const selected = field.value.includes(tag);
                    return (
                      <Chip
                        key={tag}
                        selected={selected}
                        icon={<Icon className="size-4" />}
                        onClick={() => field.onChange(selected ? field.value.filter((x) => x !== tag) : [...field.value, tag])}
                      >
                        {t(`tags.${tag}`)}
                      </Chip>
                    );
                  })}
                </div>
              )}
            />
          </Field>
        </Card>
      </div>

      <ActionBar aboveNav>
        <Button type="submit" size="lg" block loading={form.formState.isSubmitting} icon={<Sparkles className="size-5" />}>
          {t('prefs.save')}
        </Button>
      </ActionBar>
    </form>
  );
}
