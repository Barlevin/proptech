import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { BackButton, FullScreenLoader, IconButton } from '../../design';
import { useSession } from '../../stores/session';
import { cn } from '../../lib/utils';
import { usePropertyMutations, useProperty } from './api';
import { STEPS, type LocationDraft, type StepKey } from './shared';
import { DetailsStep } from './steps/DetailsStep';
import { FeaturesStep } from './steps/FeaturesStep';
import { LocationStep } from './steps/LocationStep';
import { PhotosStep } from './steps/PhotosStep';
import { PriceStep } from './steps/PriceStep';
import { ReviewStep } from './steps/ReviewStep';

const STEP_COMPONENTS = {
  location: LocationStep,
  details: DetailsStep,
  features: FeaturesStep,
  photos: PhotosStep,
  price: PriceStep,
  review: ReviewStep,
} as const;

export default function WizardPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const hasListings = useSession((s) => (s.user?.propertyCount ?? 0) > 0);
  const { data: property, isLoading } = useProperty(id);
  const mutations = usePropertyMutations(id);
  const [locationDraft, setLocationDraft] = useState<LocationDraft | null>(null);

  const requested = Math.min(STEPS.length, Math.max(1, Number(params.get('step')) || 1)) - 1;
  // Before the draft exists only the first two steps are reachable.
  const index = id ? requested : Math.min(requested, locationDraft ? 1 : 0);
  const step = STEPS[index];

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [index]);

  if (id && isLoading) return <FullScreenLoader />;

  const goTo = (key: StepKey) => setParams({ step: String(STEPS.indexOf(key) + 1) });
  const next = () => setParams({ step: String(Math.min(STEPS.length, index + 2)) });

  const StepComponent = STEP_COMPONENTS[step];

  return (
    <main className="mx-auto min-h-dvh max-w-lg pb-36 lg:max-w-2xl lg:px-4">
      <header className="glass sticky top-0 z-30 border-b border-line/50 px-5 pb-4 pt-safe">
        <div className="flex items-center justify-between">
          <BackButton className="shadow-none" />
          <span className="text-sm font-semibold text-ink-500">
            {id ? t('wizard.editTitle') : t('wizard.title')} · {t('wizard.stepOf', { n: index + 1, total: STEPS.length })}
          </span>
          <IconButton label={t('common.close')} onClick={() => navigate(hasListings ? '/seller' : '/')}>
            <X className="size-5" />
          </IconButton>
        </div>
        <div className="mt-3 flex gap-1.5" role="progressbar" aria-valuemin={1} aria-valuemax={STEPS.length} aria-valuenow={index + 1}>
          {STEPS.map((s, i) => (
            <div key={s} className="h-1.5 flex-1 overflow-hidden rounded-full bg-ink-100">
              <motion.div
                className={cn('h-full rounded-full bg-gradient-to-r from-coral-400 to-coral-600')}
                initial={false}
                animate={{ width: i <= index ? '100%' : '0%' }}
                transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
              />
            </div>
          ))}
        </div>
      </header>

      <AnimatePresence mode="wait">
        <motion.section
          key={step}
          initial={{ opacity: 0, x: 30 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -30 }}
          transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          className="px-5 pt-6 lg:pt-10"
        >
          <h1 className="text-[1.75rem] font-black leading-tight tracking-tight lg:text-4xl">{t(`wizard.steps.${step}.title`)}</h1>
          <p className="mb-6 mt-1.5 text-sm text-ink-500">{t(`wizard.steps.${step}.subtitle`)}</p>
          <StepComponent
            property={property}
            mutations={mutations}
            next={next}
            goTo={goTo}
            locationDraft={locationDraft}
            setLocationDraft={setLocationDraft}
            onCreated={(p) => {
              useSession.setState((s) => (s.user ? { user: { ...s.user, propertyCount: s.user.propertyCount + 1 } } : s));
              navigate(`/sell/${p.id}/edit?step=3`, { replace: true });
            }}
          />
        </motion.section>
      </AnimatePresence>
      <span className="sr-only" aria-live="polite">
        {t('wizard.stepOf', { n: index + 1, total: STEPS.length })}
      </span>
    </main>
  );
}
