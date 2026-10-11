import { Languages } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '../lib/utils';
import { api } from '../lib/api';
import { useSession } from '../stores/session';

export function LanguageToggle({ light, className }: { light?: boolean; className?: string }) {
  const { t, i18n } = useTranslation();
  const authenticated = useSession((s) => s.status === 'authenticated');

  const toggle = () => {
    const next = i18n.language === 'he' ? 'en' : 'he';
    void i18n.changeLanguage(next);
    if (authenticated) void api('/me', { method: 'PATCH', body: { locale: next } }).catch(() => undefined);
  };

  return (
    <button
      type="button"
      onClick={toggle}
      className={cn(
        'inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-semibold transition-colors',
        light ? 'bg-white/10 text-white hover:bg-white/20' : 'bg-white text-ink-700 shadow-soft hover:bg-ink-50',
        className,
      )}
    >
      <Languages className="size-4" />
      {t('common.language')}
    </button>
  );
}
