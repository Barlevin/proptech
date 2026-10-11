import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Heart, Lock, MapPin, MessageCircle, Phone } from 'lucide-react';
import { LEAD_PRICE_ILS, type FeedCard } from '@proptech/shared';
import { Avatar, Button } from '../../design';
import { Confetti } from '../../components/Confetti';
import { useSession } from '../../stores/session';
import { haptic } from '../../lib/utils';
import { useMatch, useUnlock } from './api';

export default function MatchCelebrationPage() {
  const { t } = useTranslation();
  const { id } = useParams();
  const navigate = useNavigate();
  const user = useSession((s) => s.user);
  const passed = (useLocation().state as { card?: FeedCard } | null)?.card;
  const match = useMatch(id);
  const unlock = useUnlock();
  const card = match.data?.property ?? passed;

  useEffect(() => haptic([20, 60, 30, 60, 40]), []);

  if (match.data?.paidAccess) return <Navigate to={`/matches/${id}`} replace />;
  if (match.isError) return <Navigate to="/matches" replace />;

  const perks = [
    { icon: Phone, label: t('match.get1') },
    { icon: MapPin, label: t('match.get2') },
    { icon: MessageCircle, label: t('match.get3') },
  ];

  return (
    <main className="relative flex min-h-dvh flex-col overflow-hidden bg-ink-950 text-white pt-safe pb-safe">
      {card?.images[0] && (
        <img src={card.images[0]} alt="" className="absolute inset-0 size-full scale-110 object-cover opacity-30 blur-2xl" />
      )}
      <div className="absolute inset-0 bg-gradient-to-b from-coral-600/40 via-ink-950/80 to-ink-950" />
      <Confetti count={60} />

      <div className="relative mx-auto flex w-full max-w-lg flex-1 flex-col px-6 pt-12">
        <div className="flex items-center justify-center" dir="ltr">
          <motion.div
            initial={{ x: -80, rotate: -20, opacity: 0 }}
            animate={{ x: 14, rotate: -8, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 160, damping: 14, delay: 0.1 }}
          >
            <Avatar name={user?.fullName ?? '?'} className="size-28 border-4 border-white text-3xl shadow-lift" />
          </motion.div>
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 300, damping: 12, delay: 0.45 }}
            className="relative z-10 flex size-14 items-center justify-center rounded-full bg-gradient-to-br from-coral-400 to-coral-600 shadow-glow"
          >
            <Heart className="size-7 fill-white text-white" />
          </motion.div>
          <motion.div
            initial={{ x: 80, rotate: 20, opacity: 0 }}
            animate={{ x: -14, rotate: 8, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 160, damping: 14, delay: 0.1 }}
            className="size-28 overflow-hidden rounded-full border-4 border-white bg-ink-800 shadow-lift"
          >
            {card?.images[0] && <img src={card.images[0]} alt="" className="size-full object-cover" />}
          </motion.div>
        </div>

        <motion.h1
          initial={{ y: 20, opacity: 0, scale: 0.9 }}
          animate={{ y: 0, opacity: 1, scale: 1 }}
          transition={{ delay: 0.55, type: 'spring', stiffness: 200, damping: 16 }}
          className="mt-8 text-center text-5xl font-black tracking-tight"
        >
          <span className="bg-gradient-to-r from-coral-300 via-white to-amber-200 bg-clip-text text-transparent">{t('match.title')}</span>
        </motion.h1>
        {card && (
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.75 }} className="mt-3 text-center text-lg text-ink-100">
            {t('match.subtitle', { street: card.streetName })}
          </motion.p>
        )}

        <motion.div
          initial={{ y: 24, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.9 }}
          className="mt-8 rounded-3xl border border-white/15 bg-white/10 p-5 backdrop-blur-xl"
        >
          <p className="text-sm font-bold text-ink-200">{t('match.whatYouGet')}</p>
          <ul className="mt-3 space-y-3">
            {perks.map(({ icon: Icon, label }) => (
              <li key={label} className="flex items-center gap-3">
                <span className="flex size-9 items-center justify-center rounded-xl bg-white/15">
                  <Icon className="size-4.5" />
                </span>
                <span className="flex-1 font-semibold">{label}</span>
                <Lock className="size-4 text-ink-300" />
              </li>
            ))}
          </ul>
        </motion.div>

        <div className="mt-auto space-y-2 pb-6 pt-8">
          <Button size="lg" block loading={unlock.isPending} disabled={!id} onClick={() => id && unlock.mutate(id)} className="shadow-glow">
            {t('match.unlockCta', { price: LEAD_PRICE_ILS })}
          </Button>
          <Button size="lg" variant="ghost" block className="text-white hover:bg-white/10" onClick={() => navigate('/discover', { replace: true })}>
            {t('match.keepSwiping')}
          </Button>
          <p className="text-center text-xs text-ink-300">{t('match.later')}</p>
        </div>
      </div>
    </main>
  );
}
