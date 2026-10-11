import { forwardRef, type ReactNode } from 'react';
import { motion, type HTMLMotionProps } from 'framer-motion';
import { cn } from '../lib/utils';
import { Spinner } from './Spinner';

type Variant = 'primary' | 'dark' | 'secondary' | 'ghost' | 'danger' | 'success';
type Size = 'sm' | 'md' | 'lg';

const variants: Record<Variant, string> = {
  primary:
    'bg-gradient-to-br from-coral-400 to-coral-600 text-white shadow-glow hover:brightness-105 disabled:shadow-none',
  dark: 'bg-ink-900 text-white hover:bg-ink-800 shadow-soft',
  secondary: 'bg-white text-ink-900 border border-line hover:border-ink-200 shadow-soft',
  ghost: 'bg-transparent text-ink-700 hover:bg-ink-50',
  danger: 'bg-coral-50 text-coral-700 hover:bg-coral-100',
  success: 'bg-mint-500 text-white hover:bg-mint-600 shadow-soft',
};

const sizes: Record<Size, string> = {
  sm: 'h-9 px-3.5 text-sm rounded-xl gap-1.5',
  md: 'h-12 px-5 text-[15px] rounded-2xl gap-2',
  lg: 'h-14 px-6 text-base rounded-2xl gap-2.5',
};

export interface ButtonProps extends Omit<HTMLMotionProps<'button'>, 'children'> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  block?: boolean;
  icon?: ReactNode;
  iconEnd?: ReactNode;
  children?: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', loading, block, icon, iconEnd, className, children, disabled, type = 'button', ...rest },
  ref,
) {
  return (
    <motion.button
      ref={ref}
      type={type}
      whileTap={disabled || loading ? undefined : { scale: 0.97 }}
      transition={{ type: 'spring', stiffness: 500, damping: 30 }}
      disabled={disabled || loading}
      className={cn(
        'inline-flex select-none items-center justify-center font-semibold transition-[background,box-shadow,filter,color] duration-200 disabled:cursor-not-allowed disabled:opacity-50',
        variants[variant],
        sizes[size],
        block && 'w-full',
        className,
      )}
      {...rest}
    >
      {loading ? <Spinner className="size-5" /> : icon}
      {children && <span className="truncate">{children}</span>}
      {!loading && iconEnd}
    </motion.button>
  );
});

export function IconButton({
  label,
  className,
  children,
  ...rest
}: Omit<HTMLMotionProps<'button'>, 'children'> & { label: string; children: ReactNode }) {
  return (
    <motion.button
      type="button"
      aria-label={label}
      title={label}
      whileTap={{ scale: 0.9 }}
      className={cn(
        'inline-flex size-10 items-center justify-center rounded-full text-ink-700 transition-colors hover:bg-ink-50',
        className,
      )}
      {...rest}
    >
      {children}
    </motion.button>
  );
}
