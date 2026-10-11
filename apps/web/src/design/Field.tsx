import { forwardRef, useId, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react';
import { cn } from '../lib/utils';

export function Field({
  label,
  hint,
  error,
  optional,
  children,
  htmlFor,
  className,
}: {
  label?: ReactNode;
  hint?: ReactNode;
  error?: string;
  optional?: string;
  children: ReactNode;
  htmlFor?: string;
  className?: string;
}) {
  return (
    <div className={cn('space-y-1.5', className)}>
      {label && (
        <label htmlFor={htmlFor} className="flex items-baseline justify-between text-sm font-semibold text-ink-800">
          <span>{label}</span>
          {optional && <span className="text-xs font-normal text-ink-400">{optional}</span>}
        </label>
      )}
      {children}
      {error ? (
        <p role="alert" className="text-xs font-medium text-coral-600">
          {error}
        </p>
      ) : (
        hint && <p className="text-xs text-ink-500">{hint}</p>
      )}
    </div>
  );
}

const inputBase =
  'w-full rounded-2xl border border-line bg-white px-4 text-[16px] text-ink-900 shadow-[inset_0_1px_2px_rgb(11_27_63/0.04)] outline-none transition placeholder:text-ink-300 focus:border-coral-400 focus:ring-4 focus:ring-coral-100 disabled:bg-ink-50 aria-[invalid=true]:border-coral-500';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  adornment?: ReactNode;
  invalid?: boolean;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { className, adornment, invalid, ...rest },
  ref,
) {
  return (
    <div className="relative" dir={rest.dir}>
      <input ref={ref} aria-invalid={invalid || undefined} className={cn(inputBase, 'h-13', adornment && 'pe-12', className)} {...rest} />
      {adornment && (
        <span className="pointer-events-none absolute inset-y-0 end-4 flex items-center text-sm font-medium text-ink-400">
          {adornment}
        </span>
      )}
    </div>
  );
});

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea(
  { className, ...rest },
  ref,
) {
  return <textarea ref={ref} className={cn(inputBase, 'min-h-28 py-3 leading-relaxed', className)} {...rest} />;
});

/** Numeric input that keeps an empty field as `null` instead of 0. */
export function NumberInput({
  value,
  onChange,
  adornment,
  invalid,
  ...rest
}: Omit<InputProps, 'value' | 'onChange' | 'type'> & {
  value: number | null | undefined;
  onChange: (value: number | null) => void;
}) {
  const id = useId();
  return (
    <Input
      id={rest.id ?? id}
      inputMode="numeric"
      type="text"
      dir="ltr"
      value={value == null ? '' : value.toLocaleString('en-US')}
      onChange={(e) => {
        const digits = e.target.value.replace(/[^\d]/g, '');
        onChange(digits === '' ? null : Number(digits));
      }}
      adornment={adornment}
      invalid={invalid}
      className="text-start tabular"
      {...rest}
    />
  );
}
