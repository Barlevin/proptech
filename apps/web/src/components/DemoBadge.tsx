import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { cn } from '../lib/utils';

export function DemoBadge({ className }: { className?: string }) {
  const { t } = useTranslation();
  const { data } = useQuery({
    queryKey: ['health'],
    queryFn: () => fetch('/api/health').then((r) => r.json() as Promise<{ demo?: boolean }>),
    staleTime: Infinity,
  });
  if (!data?.demo) return null;

  return (
    <span className={cn('rounded-full bg-amber-100 px-2.5 py-0.5 text-[0.6875rem] font-bold text-amber-700', className)}>
      {t('common.demoBadge')}
    </span>
  );
}
