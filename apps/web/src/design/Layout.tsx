import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { motion } from 'framer-motion';
import { cn } from '../lib/utils';
import { IconButton } from './Button';

export function BackButton({ to, className }: { to?: string; className?: string }) {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const Arrow = i18n.dir() === 'rtl' ? ArrowRight : ArrowLeft;
  return (
    <IconButton
      label={t('common.back')}
      className={cn('bg-white shadow-soft', className)}
      onClick={() => (to ? navigate(to) : window.history.length > 1 ? navigate(-1) : navigate('/'))}
    >
      <Arrow className="size-5" />
    </IconButton>
  );
}

export function PageHeader({
  title,
  subtitle,
  back,
  backTo,
  actions,
  className,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  back?: boolean;
  backTo?: string;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn('pt-safe px-5 pb-4 lg:pb-6 lg:pt-8', className)}>
      <div className="flex min-h-10 items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          {(back || backTo) && <BackButton to={backTo} />}
          <div className="min-w-0">
            <h1 className="truncate text-2xl font-extrabold tracking-tight text-ink-900 lg:text-3xl">{title}</h1>
          </div>
        </div>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </div>
      {subtitle && <p className="mt-1 text-sm text-ink-500">{subtitle}</p>}
    </header>
  );
}

/** Phone-width column on mobile; on desktop `wide` pages use the full content area and `narrow` ones a form-friendly width. */
export function Page({
  children,
  className,
  withNav,
  width = 'wide',
}: {
  children: ReactNode;
  className?: string;
  withNav?: boolean;
  width?: 'wide' | 'narrow';
}) {
  return (
    <motion.main
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      className={cn(
        'mx-auto min-h-dvh w-full max-w-lg lg:px-4',
        width === 'wide' ? 'lg:max-w-6xl' : 'lg:max-w-2xl',
        withNav ? 'pb-nav' : 'pb-safe',
        className,
      )}
    >
      {children}
    </motion.main>
  );
}

/**
 * Sticky footer for the primary action of a screen. `aboveNav` floats it over the bottom navigation
 * on mobile and over the content area (beside the side navigation) on desktop.
 */
export function ActionBar({ children, className, aboveNav }: { children: ReactNode; className?: string; aboveNav?: boolean }) {
  return (
    <div
      className={cn(
        'fixed inset-x-0 z-30',
        aboveNav ? 'bottom-[calc(env(safe-area-inset-bottom)+6rem)] lg:bottom-8 lg:ps-64' : 'glass bottom-0 border-t border-line/60 pb-safe',
        className,
      )}
    >
      <div className="mx-auto flex max-w-lg gap-3 px-5 pt-3 lg:max-w-2xl lg:px-9">{children}</div>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center px-8 py-14 text-center">
      <div className="relative mb-6">
        <div className="absolute inset-0 animate-pulse-ring rounded-full bg-coral-200" />
        <div className="relative flex size-20 items-center justify-center rounded-full bg-gradient-to-br from-coral-50 to-coral-100 text-coral-600">
          {icon}
        </div>
      </div>
      <h2 className="text-xl font-extrabold text-ink-900">{title}</h2>
      {description && <p className="mt-2 max-w-xs text-sm leading-relaxed text-ink-500">{description}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function Logo({ className, light }: { className?: string; light?: boolean }) {
  return (
    <div className={cn('flex items-center gap-2', className)} dir="ltr">
      <img src="/favicon.svg" alt="" className="size-8 rounded-[10px]" />
      <span className={cn('font-latin text-lg font-extrabold tracking-tight', light ? 'text-white' : 'text-ink-900')}>
        Home<span className="text-coral-500">Match</span>
      </span>
    </div>
  );
}
