import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, CreditCard, Lock, ShieldCheck, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import type { FeedCard, PaymentDto } from '@proptech/shared';
import { Button, FullScreenLoader, Input, PageHeader, Page, Segmented } from '../../design';
import { Confetti } from '../../components/Confetti';
import { api } from '../../lib/api';
import { formatPrice } from '../../lib/format';
import { useLocalizedName } from '../../lib/queries';
import { cn, errorMessage, haptic } from '../../lib/utils';
import { useUnlock } from '../matches/api';

type PaymentView = PaymentDto & { property: FeedCard };
type Method = 'card' | 'wallet';

const groups = (digits: string, sizes: number[]) => {
  const out: string[] = [];
  let i = 0;
  for (const size of sizes) {
    if (i >= digits.length) break;
    out.push(digits.slice(i, i + size));
    i += size;
  }
  return out;
};

export default function CheckoutPage() {
  const { t } = useTranslation();
  const { paymentId } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const localized = useLocalizedName();
  const unlock = useUnlock();
  const [method, setMethod] = useState<Method>('card');
  const [card, setCard] = useState({ number: '4580 1234 5678 9012', expiry: '12/29', cvc: '123' });

  const payment = useQuery({ queryKey: ['payment', paymentId], queryFn: () => api<PaymentView>(`/payments/${paymentId}`), enabled: !!paymentId });

  const pay = useMutation({
    mutationFn: async (outcome: 'succeeded' | 'failed') => {
      const [res] = await Promise.all([
        api<PaymentDto>(`/payments/${paymentId}/simulate`, { method: 'POST', body: { outcome } }),
        new Promise((r) => setTimeout(r, 1600)),
      ]);
      return res;
    },
    onSuccess: (res) => {
      haptic(res.status === 'succeeded' ? [20, 40, 20] : [60]);
      qc.setQueryData<PaymentView>(['payment', paymentId], (old) => (old ? { ...old, ...res } : old));
      void qc.invalidateQueries({ queryKey: ['matches'] });
    },
    onError: (err) => toast.error(errorMessage(t, err)),
  });

  if (payment.isPending) return <FullScreenLoader />;
  if (payment.isError || !payment.data) return <Navigate to="/matches" replace />;

  const { property, status, amount, matchId } = payment.data;
  const cardValid = card.number.replace(/\D/g, '').length >= 15 && /^\d{2}\/\d{2}$/.test(card.expiry) && card.cvc.length >= 3;

  return (
    <Page width="narrow" className="flex flex-col bg-surface">
      <PageHeader title={t('pay.title')} back backTo={`/matches/${matchId}`} />

      <AnimatePresence mode="wait">
        {status === 'pending' && !pay.isPending && (
          <motion.div key="form" exit={{ opacity: 0, y: -10 }} className="flex flex-1 flex-col gap-4 px-5 pb-6">
            <div className="flex items-center gap-3 rounded-3xl bg-white p-3 shadow-soft">
              {property.images[0] && <img src={property.images[0]} alt="" className="size-16 rounded-2xl object-cover" />}
              <div className="min-w-0 flex-1">
                <p className="text-sm text-ink-500">{t('pay.summary')}</p>
                <p className="truncate font-bold">
                  {property.streetName}, {localized(property.city)}
                </p>
              </div>
            </div>

            <div className="rounded-3xl bg-white p-5 shadow-soft">
              <div className="flex items-baseline justify-between">
                <span className="font-semibold text-ink-700">{t('pay.total')}</span>
                <span className="tabular text-3xl font-black">{formatPrice(amount)}</span>
              </div>
            </div>

            <div className="rounded-3xl bg-white p-5 shadow-soft">
              <p className="mb-3 text-sm font-bold text-ink-700">{t('pay.method')}</p>
              <Segmented
                value={method}
                onChange={setMethod}
                options={[
                  { value: 'card', label: t('pay.card') },
                  { value: 'wallet', label: 'Apple / Google Pay' },
                ]}
              />

              {method === 'card' ? (
                <div className="mt-5 space-y-3" dir="ltr">
                  <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-ink-800 to-ink-950 p-5 text-white shadow-lift">
                    <div className="absolute -right-10 -top-10 size-40 rounded-full bg-coral-500/30 blur-2xl" />
                    <CreditCard className="size-7 opacity-80" />
                    <p className="mt-6 whitespace-nowrap font-latin text-lg tracking-[0.12em] tabular">{card.number || '•••• •••• •••• ••••'}</p>
                    <p className="mt-3 font-latin text-xs opacity-70">{card.expiry || 'MM/YY'}</p>
                  </div>
                  <Input
                    aria-label={t('pay.cardNumber')}
                    placeholder={t('pay.cardNumber')}
                    inputMode="numeric"
                    autoComplete="cc-number"
                    value={card.number}
                    onChange={(e) => setCard((c) => ({ ...c, number: groups(e.target.value.replace(/\D/g, '').slice(0, 16), [4, 4, 4, 4]).join(' ') }))}
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <Input
                      aria-label={t('pay.expiry')}
                      placeholder="MM/YY"
                      inputMode="numeric"
                      autoComplete="cc-exp"
                      value={card.expiry}
                      onChange={(e) => setCard((c) => ({ ...c, expiry: groups(e.target.value.replace(/\D/g, '').slice(0, 4), [2, 2]).join('/') }))}
                    />
                    <Input
                      aria-label={t('pay.cvc')}
                      placeholder={t('pay.cvc')}
                      inputMode="numeric"
                      autoComplete="cc-csc"
                      value={card.cvc}
                      onChange={(e) => setCard((c) => ({ ...c, cvc: e.target.value.replace(/\D/g, '').slice(0, 4) }))}
                    />
                  </div>
                </div>
              ) : (
                <div className="mt-5 grid gap-3">
                  <button type="button" onClick={() => pay.mutate('succeeded')} className="flex h-14 items-center justify-center rounded-2xl bg-black font-latin text-lg font-semibold text-white transition active:scale-[0.98]">
                    Apple Pay
                  </button>
                  <button type="button" onClick={() => pay.mutate('succeeded')} className="flex h-14 items-center justify-center gap-1 rounded-2xl border border-line bg-white font-latin text-lg font-semibold text-ink-900 transition active:scale-[0.98]">
                    <span className="font-black text-[#4285f4]">G</span>
                    oogle Pay
                  </button>
                </div>
              )}
            </div>

            <p className="flex items-center justify-center gap-1.5 text-xs text-ink-500">
              <ShieldCheck className="size-4 text-mint-500" />
              {t('pay.secure')}
            </p>
            <p className="rounded-2xl bg-amber-100 px-4 py-2.5 text-center text-xs font-semibold text-amber-700">{t('pay.mockNotice')}</p>

            <div className="sticky bottom-0 -mx-5 mt-auto space-y-1 bg-gradient-to-t from-surface via-surface to-surface/0 px-5 pb-safe pt-4">
              {method === 'card' && (
                <Button size="lg" block icon={<Lock className="size-4" />} disabled={!cardValid} onClick={() => pay.mutate('succeeded')}>
                  {t('pay.payCta', { price: amount })}
                </Button>
              )}
              <button type="button" onClick={() => pay.mutate('failed')} className="w-full py-2 text-center text-xs font-semibold text-ink-400 underline-offset-2 hover:underline">
                {t('pay.simulateFail')}
              </button>
            </div>
          </motion.div>
        )}

        {pay.isPending && (
          <motion.div key="processing" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex flex-1 flex-col items-center justify-center gap-5 px-6 pb-24">
            <div className="relative size-20">
              <span className="absolute inset-0 animate-ping rounded-full bg-coral-200" />
              <span className="relative flex size-20 items-center justify-center rounded-full bg-gradient-to-br from-coral-400 to-coral-600 text-white shadow-glow">
                <Lock className="size-8" />
              </span>
            </div>
            <p className="text-lg font-bold">{t('pay.processing')}</p>
          </motion.div>
        )}

        {status !== 'pending' && !pay.isPending && (
          <motion.div
            key="result"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="relative flex flex-1 flex-col items-center justify-center px-6 pb-10 text-center"
          >
            {status === 'succeeded' && <Confetti />}
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 260, damping: 14 }}
              className={cn('flex size-24 items-center justify-center rounded-full', status === 'succeeded' ? 'bg-mint-100 text-mint-500' : 'bg-coral-100 text-coral-600')}
            >
              {status === 'succeeded' ? <CheckCircle2 className="size-14" /> : <XCircle className="size-14" />}
            </motion.div>
            <h2 className="mt-6 text-2xl font-black">{t(status === 'succeeded' ? 'pay.successTitle' : 'pay.failedTitle')}</h2>
            <p className="mt-2 max-w-xs text-ink-500">{t(status === 'succeeded' ? 'pay.successDesc' : 'pay.failedDesc')}</p>
            <div className="mt-10 w-full max-w-sm">
              {status === 'succeeded' ? (
                <Button size="lg" block variant="success" onClick={() => navigate(`/matches/${matchId}`, { replace: true })}>
                  {t('pay.toContact')}
                </Button>
              ) : (
                <Button size="lg" block loading={unlock.isPending} onClick={() => unlock.mutate(matchId)}>
                  {t('pay.tryAgain')}
                </Button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </Page>
  );
}
