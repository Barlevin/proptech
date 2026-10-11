import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { motion } from 'framer-motion';
import { Home, PartyPopper, Search } from 'lucide-react';
import type { UserDto } from '@proptech/shared';
import { Button, Field, Input, OptionCard } from '../../design';
import { AuthLayout } from '../../components/AuthLayout';
import { api } from '../../lib/api';
import { errorMessage } from '../../lib/utils';
import { INTENDED_ROLE_KEY, homePathFor, useSession } from '../../stores/session';

const schema = z.object({
  fullName: z.string().trim().min(2, 'required'),
  email: z.string().trim().email('validation_error').or(z.literal('')),
  role: z.enum(['seller', 'buyer']),
});
type FormValues = z.infer<typeof schema>;

export default function WelcomePage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user, setSession } = useSession();
  const intended = sessionStorage.getItem(INTENDED_ROLE_KEY);
  const isAdmin = user?.role === 'admin';

  const form = useForm<FormValues>({
    resolver: zodResolver(isAdmin ? schema.omit({ role: true }) : schema),
    defaultValues: {
      fullName: user?.fullName ?? '',
      email: user?.email ?? '',
      role: (user?.role === 'seller' || user?.role === 'buyer' ? user.role : intended === 'seller' ? 'seller' : 'buyer'),
    },
  });

  const submit = async (values: FormValues) => {
    try {
      const res = await api<{ user: UserDto; accessToken: string }>('/me', {
        method: 'PATCH',
        body: isAdmin ? { fullName: values.fullName, email: values.email } : values,
      });
      sessionStorage.removeItem(INTENDED_ROLE_KEY);
      setSession(res.accessToken, res.user);
      navigate(homePathFor(res.user), { replace: true });
    } catch (err) {
      toast.error(errorMessage(t, err));
    }
  };

  const errors = form.formState.errors;

  return (
    <AuthLayout>
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col px-5 pb-safe pt-safe lg:min-h-0 lg:w-full lg:max-w-md lg:py-12">
      <motion.form
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        onSubmit={form.handleSubmit(submit)}
        className="mt-8 flex flex-1 flex-col"
      >
        <div className="flex size-16 items-center justify-center rounded-3xl bg-gradient-to-br from-coral-400 to-coral-600 text-white shadow-glow">
          <PartyPopper className="size-7" />
        </div>
        <h1 className="mt-5 text-3xl font-black tracking-tight">{t('welcome.title')}</h1>
        <p className="mt-2 text-ink-500">{t('welcome.subtitle')}</p>

        <div className="mt-8 space-y-5">
          <Field label={t('welcome.nameLabel')} htmlFor="fullName" error={errors.fullName && t(`errors.${errors.fullName.message}`)}>
            <Input id="fullName" autoComplete="name" placeholder={t('welcome.namePlaceholder')} invalid={Boolean(errors.fullName)} {...form.register('fullName')} />
          </Field>
          <Field label={t('welcome.emailLabel')} optional={t('common.optional')} htmlFor="email" error={errors.email && t(`errors.${errors.email.message}`)}>
            <Input id="email" type="email" dir="ltr" autoComplete="email" inputMode="email" className="text-start" {...form.register('email')} />
          </Field>

          {!isAdmin && (
            <div>
              <p className="mb-3 text-sm font-semibold text-ink-800">{t('welcome.roleQuestion')}</p>
              <Controller
                control={form.control}
                name="role"
                render={({ field }) => (
                  <div className="space-y-3">
                    <OptionCard
                      selected={field.value === 'buyer'}
                      onClick={() => field.onChange('buyer')}
                      icon={<Search className="size-5" />}
                      title={t('welcome.roleBuyer')}
                      description={t('welcome.roleBuyerDesc')}
                    />
                    <OptionCard
                      selected={field.value === 'seller'}
                      onClick={() => field.onChange('seller')}
                      icon={<Home className="size-5" />}
                      title={t('welcome.roleSeller')}
                      description={t('welcome.roleSellerDesc')}
                    />
                  </div>
                )}
              />
            </div>
          )}
        </div>

        <div className="mt-auto pt-8 lg:mt-0">
          <Button type="submit" size="lg" block loading={form.formState.isSubmitting}>
            {t('welcome.start')}
          </Button>
        </div>
      </motion.form>
    </main>
    </AuthLayout>
  );
}
