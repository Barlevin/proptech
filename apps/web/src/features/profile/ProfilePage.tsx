import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { toast } from 'sonner';
import { ArrowLeftRight, Download, Languages, LogOut, Phone } from 'lucide-react';
import type { UserDto } from '@proptech/shared';
import { Avatar, Button, Card, Field, Input, Page, PageHeader, Segmented } from '../../design';
import { api } from '../../lib/api';
import { formatPhone } from '../../lib/format';
import { errorMessage } from '../../lib/utils';
import { homePathFor, useSession } from '../../stores/session';

const schema = z.object({
  fullName: z.string().trim().min(2, 'required'),
  email: z.string().trim().email('validation_error').or(z.literal('')),
});

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
}

export default function ProfilePage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, setSession, clear } = useSession();
  const [installEvent, setInstallEvent] = useState<InstallPromptEvent | null>(null);
  const [switching, setSwitching] = useState(false);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallEvent(e as InstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { fullName: user?.fullName ?? '', email: user?.email ?? '' },
  });

  if (!user) return null;

  const update = async (body: Record<string, unknown>) => {
    const res = await api<{ user: UserDto; accessToken: string }>('/me', { method: 'PATCH', body });
    setSession(res.accessToken, res.user);
    return res.user;
  };

  const save = form.handleSubmit(async (values) => {
    try {
      await update(values);
      form.reset(values);
      toast.success(t('profile.saved'));
    } catch (err) {
      toast.error(errorMessage(t, err));
    }
  });

  const switchRole = async () => {
    setSwitching(true);
    try {
      const updated = await update({ role: user.role === 'seller' ? 'buyer' : 'seller' });
      queryClient.clear();
      navigate(homePathFor(updated), { replace: true });
    } catch (err) {
      toast.error(errorMessage(t, err));
    } finally {
      setSwitching(false);
    }
  };

  const logout = async () => {
    await api('/auth/logout', { method: 'POST', noRefresh: true }).catch(() => undefined);
    queryClient.clear();
    clear();
    navigate('/', { replace: true });
  };

  const changeLanguage = (lng: 'he' | 'en') => {
    void i18n.changeLanguage(lng);
    void update({ locale: lng }).catch(() => undefined);
  };

  return (
    <Page withNav width="narrow">
      <PageHeader title={t('profile.title')} />
      <div className="space-y-4 px-5">
        <Card className="flex items-center gap-4">
          <Avatar name={user.fullName ?? ''} className="size-14 text-lg" />
          <div className="min-w-0">
            <div className="truncate text-lg font-extrabold">{user.fullName}</div>
            {user.phone && (
              <div className="mt-0.5 flex items-center gap-1.5 text-sm text-ink-500">
                <Phone className="size-3.5" />
                <bdi dir="ltr" className="font-latin">{formatPhone(user.phone)}</bdi>
              </div>
            )}
          </div>
        </Card>

        <Card>
          <form onSubmit={save} className="space-y-4">
            <Field label={t('profile.name')} htmlFor="p-name" error={form.formState.errors.fullName && t('errors.required')}>
              <Input id="p-name" autoComplete="name" {...form.register('fullName')} />
            </Field>
            <Field label={t('profile.email')} htmlFor="p-email" error={form.formState.errors.email && t('errors.validation_error')}>
              <Input id="p-email" type="email" dir="ltr" className="text-start" autoComplete="email" {...form.register('email')} />
            </Field>
            <Button type="submit" variant="dark" block loading={form.formState.isSubmitting} disabled={!form.formState.isDirty}>
              {t('common.save')}
            </Button>
          </form>
        </Card>

        <Card className="space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-ink-800">
            <Languages className="size-4" />
            {t('profile.language')}
          </div>
          <Segmented
            value={i18n.language === 'en' ? 'en' : 'he'}
            onChange={changeLanguage}
            options={[
              { value: 'he', label: 'עברית' },
              { value: 'en', label: 'English' },
            ]}
          />
        </Card>

        {user.role !== 'admin' && (
          <Button variant="secondary" block size="lg" loading={switching} onClick={switchRole} icon={<ArrowLeftRight className="size-5" />}>
            {user.role === 'seller' ? t('profile.switchToBuyer') : t('profile.switchToSeller')}
          </Button>
        )}

        {installEvent && (
          <Card className="flex items-center gap-4 bg-ink-900 text-white">
            <div className="min-w-0 flex-1">
              <div className="font-bold">{t('profile.installTitle')}</div>
              <div className="text-sm text-ink-300">{t('profile.installDesc')}</div>
            </div>
            <Button size="sm" icon={<Download className="size-4" />} onClick={() => void installEvent.prompt().then(() => setInstallEvent(null))}>
              {t('profile.install')}
            </Button>
          </Card>
        )}

        <Button variant="danger" block size="lg" onClick={logout} icon={<LogOut className="size-5" />}>
          {t('profile.logout')}
        </Button>
      </div>
    </Page>
  );
}
