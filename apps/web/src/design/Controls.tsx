import * as SliderPrimitive from '@radix-ui/react-slider';
import * as SwitchPrimitive from '@radix-ui/react-switch';
import { useTranslation } from 'react-i18next';
import { cn } from '../lib/utils';

export function RangeSlider({
  value,
  onChange,
  min,
  max,
  step,
  labels,
}: {
  value: number[];
  onChange: (value: number[]) => void;
  min: number;
  max: number;
  step: number;
  labels?: string[];
}) {
  const { i18n } = useTranslation();
  return (
    <SliderPrimitive.Root
      dir={i18n.dir()}
      className="relative flex h-10 w-full touch-none select-none items-center"
      value={value}
      min={min}
      max={max}
      step={step}
      minStepsBetweenThumbs={1}
      onValueChange={onChange}
    >
      <SliderPrimitive.Track className="relative h-1.5 grow overflow-hidden rounded-full bg-ink-100">
        <SliderPrimitive.Range className="absolute h-full rounded-full bg-gradient-to-r from-coral-400 to-coral-600" />
      </SliderPrimitive.Track>
      {value.map((_, i) => (
        <SliderPrimitive.Thumb
          key={i}
          aria-label={labels?.[i]}
          className="block size-7 rounded-full border-[3px] border-white bg-coral-500 shadow-lift outline-none transition-transform focus-visible:ring-4 focus-visible:ring-coral-200 active:scale-110"
        />
      ))}
    </SliderPrimitive.Root>
  );
}

export function Switch({
  checked,
  onCheckedChange,
  label,
}: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  label: string;
}) {
  const { i18n } = useTranslation();
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 py-1">
      <span className="text-sm font-semibold text-ink-800">{label}</span>
      <SwitchPrimitive.Root
        dir={i18n.dir()}
        checked={checked}
        onCheckedChange={onCheckedChange}
        className={cn(
          'relative h-7 w-12 shrink-0 rounded-full transition-colors',
          checked ? 'bg-coral-500' : 'bg-ink-200',
        )}
      >
        <SwitchPrimitive.Thumb className="block size-6 translate-x-0.5 rounded-full bg-white shadow-soft transition-transform data-[state=checked]:translate-x-[1.375rem] rtl:-translate-x-0.5 rtl:data-[state=checked]:-translate-x-[1.375rem]" />
      </SwitchPrimitive.Root>
    </label>
  );
}
