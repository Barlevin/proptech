import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Heart, Home, KeyRound, Search, SlidersHorizontal, Sparkles } from 'lucide-react';
import { LEAD_PRICE_ILS } from '@proptech/shared';
import { Logo } from '../../design';
import { DemoBadge } from '../../components/DemoBadge';
import { LanguageToggle } from '../../components/LanguageToggle';
import { INTENDED_ROLE_KEY } from '../../stores/session';

const HERO_IMAGES = [
  'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=600&q=70&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=600&q=70&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=600&q=70&auto=format&fit=crop',
];
export default function LandingPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const Arrow = i18n.dir() === 'rtl' ? ArrowLeft : ArrowRight;

  const start = (role: 'seller' | 'buyer') => {
    sessionStorage.setItem(INTENDED_ROLE_KEY, role);
    navigate(`/login?role=${role}`);
  };

  const roles = [
    { role: 'seller' as const, icon: Home, title: t('landing.sellerTitle'), desc: t('landing.sellerDesc'), tone: 'from-coral-400 to-coral-600' },
    { role: 'buyer' as const, icon: Search, title: t('landing.buyerTitle'), desc: t('landing.buyerDesc'), tone: 'from-ink-600 to-ink-900' },
  ];

  const steps = [
    { icon: SlidersHorizontal, title: t('landing.how1Title'), desc: t('landing.how1Desc') },
    { icon: Heart, title: t('landing.how2Title'), desc: t('landing.how2Desc') },
    { icon: KeyRound, title: t('landing.how3Title'), desc: t('landing.how3Desc') },
  ];

  return (
    <main className="mx-auto min-h-dvh max-w-lg pb-safe lg:max-w-none">
      <section className="bg-hero relative overflow-hidden rounded-b-[2.5rem] px-6 pb-36 pt-safe text-white lg:rounded-b-[3.5rem] lg:px-10 lg:pb-44">
        <div className="mx-auto flex items-center justify-between pt-2 lg:max-w-6xl lg:pt-6">
          <div className="flex items-center gap-2.5">
            <Logo light />
            <DemoBadge />
          </div>
          <LanguageToggle light />
        </div>

        <div className="mx-auto lg:mt-10 lg:grid lg:max-w-6xl lg:grid-cols-2 lg:items-center lg:gap-16">
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }} className="mt-10 lg:mt-0">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold backdrop-blur">
            <Sparkles className="size-3.5 text-coral-400" />
            {t('landing.eyebrow')}
          </span>
          <h1 className="mt-4 whitespace-pre-line text-[2.5rem] font-black leading-[1.05] tracking-tight lg:text-6xl">{t('landing.title')}</h1>
          <p className="mt-4 max-w-sm text-[15px] leading-relaxed text-ink-200 lg:max-w-md lg:text-lg">{t('landing.subtitle')}</p>
        </motion.div>

        <div className="pointer-events-none relative mt-8 h-56 lg:mt-0 lg:h-80" aria-hidden>
          {HERO_IMAGES.map((src, i) => (
            <motion.div
              key={src}
              initial={{ opacity: 0, y: 40, rotate: 0 }}
              animate={{ opacity: 1, y: 0, rotate: [-8, 4, -2][i] }}
              transition={{ delay: 0.2 + i * 0.12, type: 'spring', stiffness: 120, damping: 16 }}
              className="absolute top-0 h-52 w-40 overflow-hidden rounded-3xl border-4 border-white/90 shadow-lift lg:h-76 lg:w-56"
              style={{ insetInlineStart: `${8 + i * 26}%`, zIndex: i }}
            >
              <img src={src} alt="" className="size-full object-cover" />
            </motion.div>
          ))}
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.8, type: 'spring', stiffness: 260, damping: 14 }}
            className="absolute -bottom-2 end-6 z-10"
          >
            <div className="flex animate-float items-center gap-2 rounded-2xl bg-white px-3 py-2 text-ink-900 shadow-lift">
              <span className="flex size-8 items-center justify-center rounded-full bg-gradient-to-br from-coral-400 to-coral-600 text-white">
                <Heart className="size-4 fill-current" />
              </span>
              <span className="text-sm font-bold">{t('discover.matchScore', { score: 94 })}</span>
            </div>
          </motion.div>
        </div>
        </div>
      </section>

      <section className="relative z-10 -mt-24 space-y-3 px-5 lg:mx-auto lg:-mt-28 lg:grid lg:max-w-6xl lg:grid-cols-2 lg:gap-5 lg:space-y-0 lg:px-10">
        {roles.map(({ role, icon: Icon, title, desc, tone }, i) => (
          <motion.button
            key={role}
            type="button"
            onClick={() => start(role)}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.35 + i * 0.1 }}
            whileTap={{ scale: 0.98 }}
            className="flex w-full items-center gap-4 rounded-[1.75rem] bg-white p-5 text-start shadow-lift transition-shadow hover:shadow-glow lg:p-7"
          >
            <span className={`flex size-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${tone} text-white`}>
              <Icon className="size-6" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-lg font-extrabold">{title}</span>
              <span className="mt-0.5 block text-sm leading-snug text-ink-500">{desc}</span>
            </span>
            <Arrow className="size-5 shrink-0 text-ink-300" />
          </motion.button>
        ))}
      </section>

      <section className="mt-6 grid grid-cols-3 gap-2 px-5 lg:mx-auto lg:mt-10 lg:max-w-6xl lg:gap-5 lg:px-10">
        {[
          { value: '2,400+', label: t('landing.statDeals') },
          { value: '10', label: t('landing.statCities') },
          { value: `₪${LEAD_PRICE_ILS}`, label: t('landing.statPay') },
        ].map((s) => (
          <div key={s.label} className="rounded-2xl bg-white/70 p-3 text-center lg:p-6">
            <div className="font-latin text-xl font-black text-ink-900 lg:text-3xl" dir="ltr">{s.value}</div>
            <div className="mt-0.5 text-[11px] leading-tight text-ink-500 lg:mt-1 lg:text-sm">{s.label}</div>
          </div>
        ))}
      </section>

      <section className="mt-10 px-5 lg:mx-auto lg:mt-16 lg:max-w-6xl lg:px-10">
        <h2 className="mb-4 text-xl font-extrabold lg:mb-6 lg:text-3xl">{t('landing.howTitle')}</h2>
        <ol className="space-y-3 lg:grid lg:grid-cols-3 lg:gap-5 lg:space-y-0">
          {steps.map(({ icon: Icon, title, desc }, i) => (
            <li key={title} className="flex items-start gap-4 rounded-3xl bg-white p-4 shadow-soft lg:flex-col lg:p-6">
              <span className="relative flex size-12 shrink-0 items-center justify-center rounded-2xl bg-coral-50 text-coral-600">
                <Icon className="size-5" />
                <span className="absolute -end-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full bg-ink-900 text-[10px] font-bold text-white">
                  {i + 1}
                </span>
              </span>
              <div>
                <div className="font-bold">{title}</div>
                <div className="mt-0.5 text-sm text-ink-500">{desc}</div>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <p className="mt-10 pb-6 text-center text-sm text-ink-500 lg:mt-14 lg:pb-12 lg:text-base">
        {t('landing.haveAccount')}{' '}
        <button type="button" onClick={() => navigate('/login')} className="font-bold text-coral-600">
          {t('landing.login')}
        </button>
      </p>
    </main>
  );
}
