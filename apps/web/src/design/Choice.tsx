import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { Check } from 'lucide-react';
import { cn, haptic } from '../lib/utils';

export function Chip({
  selected,
  onClick,
  icon,
  children,
  className,
}: {
  selected?: boolean;
  onClick?: () => void;
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.94 }}
      aria-pressed={selected}
      onClick={() => {
        haptic(8);
        onClick?.();
      }}
      className={cn(
        'inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-4 text-sm font-semibold transition-colors',
        selected
          ? 'border-ink-900 bg-ink-900 text-white shadow-soft'
          : 'border-line bg-white text-ink-700 hover:border-ink-200',
        className,
      )}
    >
      {icon}
      {children}
    </motion.button>
  );
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: ReactNode }[];
}) {
  const index = Math.max(0, options.findIndex((o) => o.value === value));
  const share = `(100% - 0.5rem) / ${options.length}`;

  // A CSS-positioned pill rather than a framer `layoutId`: a moved layoutId element stalls the exit of
  // any parent inside <AnimatePresence mode="wait">, leaving that screen blank.
  return (
    <div role="radiogroup" className="relative flex rounded-2xl bg-ink-100/70 p-1">
      <span
        aria-hidden
        className="absolute inset-y-1 rounded-xl bg-white shadow-soft transition-[inset-inline-start] duration-300 ease-[cubic-bezier(0.22,1.2,0.36,1)]"
        style={{ width: `calc(${share})`, insetInlineStart: `calc(0.25rem + ${index} * ${share})` }}
      />
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => {
              haptic(8);
              onChange(o.value);
            }}
            className={cn(
              'relative z-10 flex h-11 min-w-0 flex-1 basis-0 items-center justify-center gap-1.5 rounded-xl text-sm font-semibold transition-colors',
              active ? 'text-ink-900' : 'text-ink-500',
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function OptionCard({
  selected,
  onClick,
  icon,
  title,
  description,
}: {
  selected: boolean;
  onClick: () => void;
  icon: ReactNode;
  title: ReactNode;
  description?: ReactNode;
}) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.98 }}
      aria-pressed={selected}
      onClick={() => {
        haptic(8);
        onClick();
      }}
      className={cn(
        'relative flex w-full items-center gap-4 rounded-3xl border-2 bg-white p-4 text-start transition-colors',
        selected ? 'border-coral-500 shadow-[0_8px_24px_rgb(240_78_62/0.15)]' : 'border-line hover:border-ink-200',
      )}
    >
      <div
        className={cn(
          'flex size-12 shrink-0 items-center justify-center rounded-2xl transition-colors',
          selected ? 'bg-coral-500 text-white' : 'bg-ink-50 text-ink-700',
        )}
      >
        {icon}
      </div>
      <div className="min-w-0 flex-1">
        <div className="font-bold text-ink-900">{title}</div>
        {description && <div className="mt-0.5 text-sm text-ink-500">{description}</div>}
      </div>
      <div
        className={cn(
          'flex size-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors',
          selected ? 'border-coral-500 bg-coral-500 text-white' : 'border-ink-200',
        )}
      >
        {selected && <Check className="size-3.5" strokeWidth={3} />}
      </div>
    </motion.button>
  );
}
