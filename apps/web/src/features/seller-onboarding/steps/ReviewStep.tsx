import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion } from 'framer-motion';
import { toast } from 'sonner';
import { CheckCircle2, Pencil, Rocket } from 'lucide-react';
import type { PropertyDto } from '@proptech/shared';
import { ActionBar, Badge, Button, Card, TAG_ICONS } from '../../../design';
import { Confetti } from '../../../components/Confetti';
import { formatNumber, formatPrice } from '../../../lib/format';
import { useLocalizedName } from '../../../lib/queries';
import { errorMessage, haptic } from '../../../lib/utils';
import type { StepKey, StepProps } from '../shared';

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between py-2 text-sm">
      <span className="text-ink-500">{label}</span>
      <span className="font-semibold text-ink-900">{value}</span>
    </div>
  );
}

export function ReviewStep({ property, mutations, goTo }: StepProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const localized = useLocalizedName();
  const [published, setPublished] = useState<PropertyDto | null>(null);

  if (!property) return null;
  const isLive = property.status === 'active' || property.status === 'pending';

  const publish = async () => {
    try {
      const p = await mutations.publish.mutateAsync();
      haptic([20, 60, 20, 60, 40]);
      setPublished(p);
    } catch (err) {
      toast.error(errorMessage(t, err));
    }
  };

  const section = (title: string, step: StepKey, children: React.ReactNode) => (
    <Card className="p-4">
      <div className="mb-1 flex items-center justify-between">
        <h3 className="font-bold">{title}</h3>
        <button type="button" onClick={() => goTo(step)} className="flex items-center gap-1 text-sm font-semibold text-coral-600">
          <Pencil className="size-3.5" />
          {t('common.edit')}
        </button>
      </div>
      {children}
    </Card>
  );

  return (
    <div className="space-y-4">
      {property.images[0] && (
        <div className="relative aspect-[16/10] overflow-hidden rounded-[1.75rem] shadow-lift">
          <img src={property.images[0].url} alt="" className="size-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-ink-950/80 via-transparent" />
          <div className="absolute inset-x-0 bottom-0 p-5 text-white">
            <div className="text-2xl font-black tabular">{formatPrice(property.askingPrice)}</div>
            <div className="text-sm text-ink-100">
              {property.streetName} {property.houseNumber}, {localized(property.city)}
            </div>
          </div>
        </div>
      )}

      {section(t('wizard.steps.location.title'), 'location', (
        <>
          <Row label={t('wizard.dealType')} value={t(`common.${property.dealType}`)} />
          <Row label={t('wizard.city')} value={localized(property.city)} />
          <Row label={t('wizard.street')} value={`${property.streetName} ${property.houseNumber}`} />
          {property.floor != null && <Row label={t('wizard.floor')} value={property.totalFloors ? `${property.floor}/${property.totalFloors}` : property.floor} />}
        </>
      ))}

      {section(t('wizard.steps.details.title'), 'details', (
        <>
          <Row label={t('wizard.rooms')} value={formatNumber(property.rooms)} />
          <Row label={t('wizard.sqftBuilt')} value={property.sqftBuilt} />
          {property.sqftLot != null && <Row label={t('wizard.sqftLot')} value={property.sqftLot} />}
          {property.buildYear != null && <Row label={t('wizard.buildYear')} value={property.buildYear} />}
          {property.renovationYear != null && <Row label={t('wizard.renovationYear')} value={property.renovationYear} />}
        </>
      ))}

      {section(t('wizard.steps.features.title'), 'features', (
        <div className="flex flex-wrap gap-1.5 pt-2">
          {property.tags.map((tag) => {
            const Icon = TAG_ICONS[tag];
            return (
              <Badge key={tag} icon={<Icon className="size-3.5" />}>
                {t(`tags.${tag}`)}
              </Badge>
            );
          })}
          {[property.kitchenBrand, ...property.brands].filter(Boolean).map((b) => (
            <Badge key={b} tone="ink" className="font-latin">
              {b}
            </Badge>
          ))}
        </div>
      ))}

      {section(t('wizard.steps.price.title'), 'price', (
        <>
          <Row label={t('wizard.askingPrice')} value={formatPrice(property.askingPrice)} />
          {property.systemValPrice != null && <Row label={t('wizard.estimate')} value={formatPrice(property.systemValPrice)} />}
          <Row label={t('wizard.businessModel')} value={t(`wizard.${property.businessModel}`)} />
        </>
      ))}

      <ActionBar>
        {isLive ? (
          <Button size="lg" block variant="dark" onClick={() => navigate('/seller')} icon={<CheckCircle2 className="size-5" />}>
            {t('wizard.saveChanges')}
          </Button>
        ) : (
          <Button size="lg" block loading={mutations.publish.isPending} onClick={publish} icon={<Rocket className="size-5" />}>
            {t('wizard.publish')}
          </Button>
        )}
      </ActionBar>

      <AnimatePresence>
        {published && (
          <motion.div
            className="bg-hero fixed inset-0 z-50 flex flex-col items-center justify-center px-8 text-center text-white"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
          >
            <Confetti />
            <motion.div
              initial={{ scale: 0, rotate: -20 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 220, damping: 12, delay: 0.1 }}
              className="flex size-24 items-center justify-center rounded-[2rem] bg-gradient-to-br from-coral-400 to-coral-600 shadow-glow"
            >
              <Rocket className="size-11" />
            </motion.div>
            <motion.h2 initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.25 }} className="mt-8 text-4xl font-black">
              {t('wizard.publishedTitle')}
            </motion.h2>
            <motion.p initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.35 }} className="mt-3 max-w-xs text-ink-200">
              {published.status === 'pending' ? t('wizard.pendingDesc') : t('wizard.publishedDesc')}
            </motion.p>
            <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.5 }} className="mt-10 w-full max-w-xs">
              <Button size="lg" block onClick={() => navigate('/seller', { replace: true })}>
                {t('wizard.goDashboard')}
              </Button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
