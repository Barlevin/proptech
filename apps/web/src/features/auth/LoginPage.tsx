import { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AnimatePresence, motion } from 'framer-motion';
import { z } from 'zod';
import { toast } from 'sonner';
import { MessageSquareText, Phone, Wand2 } from 'lucide-react';
import { normalizeIsraeliPhone, type AuthResponse } from '@proptech/shared';
import { BackButton, Button, Field, Input, Logo } from '../../design';
import { AuthLayout } from '../../components/AuthLayout';
import { LanguageToggle } from '../../components/LanguageToggle';
import { api, ApiError } from '../../lib/api';
import { formatPhone } from '../../lib/format';
import { errorMessage, haptic } from '../../lib/utils';
import { homePathFor, useSession } from '../../stores/session';
import { GoogleButton, googleSignInAvailable } from './GoogleButton';
import { OtpInput } from './OtpInput';

const phoneForm = z.object({
  phone: z.string().refine((v) => normalizeIsraeliPhone(v) != null, 'invalid_phone'),
});

const RESEND_SECONDS = 30;

export default function LoginPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const role = params.get('role');
  const setSession = useSession((s) => s.setSession);

  const [phone, setPhone] = useState<string | null>(null);
  const [devCode, setDevCode] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [resendIn, setResendIn] = useState(0);

  const form = useForm<z.infer<typeof phoneForm>>({ resolver: zodResolver(phoneForm), defaultValues: { phone: '' } });

  useEffect(() => {
    if (resendIn <= 0) return;
    const id = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [resendIn]);

  const finish = useCallback(
    (session: AuthResponse) => {
      haptic([10, 40, 10]);
      setSession(session.accessToken, session.user);
      const from = (location.state as { from?: string } | null)?.from;
      const home = homePathFor(session.user);
      navigate(home === '/welcome' || !from ? home : from, { replace: true });
    },
    [location.state, navigate, setSession],
  );

  const requestCode = async (rawPhone: string) => {
    try {
      const res = await api<{ devCode?: string }>('/auth/otp/request', { method: 'POST', body: { phone: rawPhone }, noRefresh: true });
      setPhone(normalizeIsraeliPhone(rawPhone));
      setDevCode(res.devCode ?? null);
      setCode('');
      setCodeError(null);
      setResendIn(RESEND_SECONDS);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'validation_error') form.setError('phone', { message: 'invalid_phone' });
      else toast.error(errorMessage(t, err));
    }
  };

  const verify = async (value: string) => {
    if (!phone) return;
    setVerifying(true);
    setCodeError(null);
    try {
      finish(await api<AuthResponse>('/auth/otp/verify', { method: 'POST', body: { phone, code: value }, noRefresh: true }));
    } catch (err) {
      haptic([30, 50, 30]);
      setCodeError(errorMessage(t, err));
      setCode('');
    } finally {
      setVerifying(false);
    }
  };

  const google = useCallback(
    async (credential: string) => {
      try {
        finish(await api<AuthResponse>('/auth/google', { method: 'POST', body: { credential }, noRefresh: true }));
      } catch (err) {
        toast.error(errorMessage(t, err));
      }
    },
    [finish, t],
  );

  const subtitle = role === 'seller' ? t('auth.subtitleSeller') : role === 'buyer' ? t('auth.subtitleBuyer') : t('auth.subtitle');

  return (
    <AuthLayout>
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col px-5 pb-safe pt-safe lg:min-h-0 lg:w-full lg:max-w-md lg:py-12">
      <div className="flex items-center justify-between">
        <BackButton to={phone ? undefined : '/'} />
        <LanguageToggle />
      </div>

      <AnimatePresence mode="wait">
        {!phone ? (
          <motion.form
            key="phone"
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -24 }}
            className="mt-8 flex flex-1 flex-col"
            onSubmit={form.handleSubmit((v) => requestCode(v.phone))}
          >
            <Logo className="lg:hidden" />
            <div className="mt-8 flex size-16 items-center justify-center rounded-3xl bg-coral-100 text-coral-600">
              <Phone className="size-7" />
            </div>
            <h1 className="mt-5 text-3xl font-black tracking-tight">{t('auth.title')}</h1>
            <p className="mt-2 text-ink-500">{subtitle}</p>

            <Field
              className="mt-8"
              label={t('auth.phoneLabel')}
              htmlFor="phone"
              error={form.formState.errors.phone && t(`errors.${form.formState.errors.phone.message}`)}
            >
              <Input
                id="phone"
                type="tel"
                dir="ltr"
                inputMode="tel"
                autoComplete="tel-national"
                autoFocus
                placeholder={t('auth.phonePlaceholder')}
                invalid={Boolean(form.formState.errors.phone)}
                className="h-14 text-start font-latin text-lg tracking-wide"
                {...form.register('phone')}
              />
            </Field>

            <div className="mt-auto space-y-3 pt-8 lg:mt-0">
              <Button type="submit" size="lg" block loading={form.formState.isSubmitting} icon={<MessageSquareText className="size-5" />}>
                {t('auth.sendCode')}
              </Button>
              {googleSignInAvailable && (
                <>
                  <div className="flex items-center gap-3 text-xs text-ink-400">
                    <span className="h-px flex-1 bg-line" />
                    {t('auth.or')}
                    <span className="h-px flex-1 bg-line" />
                  </div>
                  <GoogleButton onCredential={google} />
                </>
              )}
              <p className="text-center text-xs text-ink-400">{t('auth.terms')}</p>
            </div>
          </motion.form>
        ) : (
          <motion.div
            key="code"
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -24 }}
            className="mt-8 flex flex-1 flex-col"
          >
            <div className="flex size-16 items-center justify-center rounded-3xl bg-ink-100 text-ink-700">
              <MessageSquareText className="size-7" />
            </div>
            <h1 className="mt-5 text-3xl font-black tracking-tight">{t('auth.codeTitle')}</h1>
            <p className="mt-2 text-ink-500">
              {t('auth.codeSent', { phone: '' })}
              <bdi dir="ltr" className="font-latin font-semibold text-ink-800">{formatPhone(phone)}</bdi>
            </p>

            <div className="mt-8">
              <OtpInput value={code} onChange={setCode} onComplete={verify} invalid={Boolean(codeError)} disabled={verifying} />
              {codeError && (
                <p role="alert" className="mt-3 text-sm font-medium text-coral-600">
                  {codeError}
                </p>
              )}
            </div>

            {devCode && (
              <button
                type="button"
                onClick={() => {
                  setCode(devCode);
                  void verify(devCode);
                }}
                className="mt-5 flex items-center justify-center gap-2 rounded-2xl border border-dashed border-amber-500/60 bg-amber-100/60 px-4 py-3 text-sm font-semibold text-amber-700"
              >
                <Wand2 className="size-4" />
                {t('auth.devCode', { code: devCode })}
              </button>
            )}

            <div className="mt-auto space-y-3 pt-8 lg:mt-0">
              <Button size="lg" block loading={verifying} disabled={code.length !== 6} onClick={() => verify(code)}>
                {t('auth.verify')}
              </Button>
              <div className="flex items-center justify-between text-sm">
                <button type="button" className="font-semibold text-ink-500" onClick={() => setPhone(null)}>
                  {t('auth.changeNumber')}
                </button>
                <button
                  type="button"
                  disabled={resendIn > 0}
                  className="font-semibold text-coral-600 disabled:text-ink-300"
                  onClick={() => requestCode(phone)}
                >
                  {resendIn > 0 ? t('auth.resendIn', { s: resendIn }) : t('auth.resend')}
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
    </AuthLayout>
  );
}
