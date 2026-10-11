import type { HTMLAttributes, ReactNode } from 'react';
import { initials } from '../lib/format';
import { cn } from '../lib/utils';

export function Card({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('rounded-3xl border border-line/70 bg-white p-5 shadow-soft', className)} {...rest} />;
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between">
      <h2 className="text-[15px] font-bold text-ink-900">{children}</h2>
      {action}
    </div>
  );
}

type Tone = 'neutral' | 'coral' | 'mint' | 'amber' | 'ink' | 'glass';
const tones: Record<Tone, string> = {
  neutral: 'bg-ink-50 text-ink-700',
  coral: 'bg-coral-100 text-coral-700',
  mint: 'bg-mint-100 text-mint-600',
  amber: 'bg-amber-100 text-amber-700',
  ink: 'bg-ink-900 text-white',
  glass: 'bg-white/20 text-white backdrop-blur-md border border-white/25',
};

export function Badge({ tone = 'neutral', className, children, icon }: { tone?: Tone; className?: string; children: ReactNode; icon?: ReactNode }) {
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold', tones[tone], className)}>
      {icon}
      {children}
    </span>
  );
}

export function Avatar({ name, className }: { name: string; className?: string }) {
  return (
    <div
      className={cn(
        'flex size-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-ink-600 to-ink-900 text-sm font-bold text-white',
        className,
      )}
    >
      {initials(name)}
    </div>
  );
}

export function StatCard({ label, value, icon, tone = 'ink' }: { label: string; value: ReactNode; icon: ReactNode; tone?: 'ink' | 'coral' | 'mint' | 'amber' }) {
  const iconTone = {
    ink: 'bg-ink-100 text-ink-700',
    coral: 'bg-coral-100 text-coral-600',
    mint: 'bg-mint-100 text-mint-600',
    amber: 'bg-amber-100 text-amber-600',
  }[tone];
  return (
    <div className="rounded-3xl border border-line/70 bg-white p-4 shadow-soft">
      <div className={cn('mb-3 flex size-9 items-center justify-center rounded-xl', iconTone)}>{icon}</div>
      <div className="tabular text-2xl font-extrabold tracking-tight text-ink-900">{value}</div>
      <div className="mt-0.5 text-xs font-medium text-ink-500">{label}</div>
    </div>
  );
}
