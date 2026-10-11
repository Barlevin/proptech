import { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { cn } from '../../lib/utils';

const LENGTH = 6;

/** Single real input (so iOS/Android SMS autofill works) rendered as six boxes. */
export function OtpInput({
  value,
  onChange,
  onComplete,
  invalid,
  disabled,
}: {
  value: string;
  onChange: (value: string) => void;
  onComplete: (value: string) => void;
  invalid?: boolean;
  disabled?: boolean;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [focused, setFocused] = useState(true);

  return (
    <motion.div
      dir="ltr"
      className="relative"
      animate={invalid ? { x: [0, -10, 10, -6, 6, 0] } : { x: 0 }}
      transition={{ duration: 0.4 }}
      onClick={() => ref.current?.focus()}
    >
      <input
        ref={ref}
        autoFocus
        value={value}
        disabled={disabled}
        inputMode="numeric"
        autoComplete="one-time-code"
        aria-label="code"
        maxLength={LENGTH}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, '').slice(0, LENGTH);
          onChange(digits);
          if (digits.length === LENGTH) onComplete(digits);
        }}
        className="absolute inset-0 z-10 h-full w-full cursor-text opacity-0"
      />
      <div className="flex justify-between gap-2">
        {Array.from({ length: LENGTH }, (_, i) => {
          const char = value[i];
          const active = focused && (i === value.length || (i === LENGTH - 1 && value.length === LENGTH));
          return (
            <div
              key={i}
              className={cn(
                'flex h-15 flex-1 items-center justify-center rounded-2xl border-2 bg-white font-latin text-2xl font-bold tabular transition-all',
                invalid ? 'border-coral-500 text-coral-600' : active ? 'border-ink-900 shadow-soft' : char ? 'border-ink-200' : 'border-line',
              )}
            >
              {char ?? (active && <span className="h-6 w-0.5 animate-pulse rounded bg-ink-900" />)}
            </div>
          );
        })}
      </div>
    </motion.div>
  );
}
