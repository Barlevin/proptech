import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { TFunction } from 'i18next';
import { ApiError } from './api';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function haptic(pattern: number | number[] = 12) {
  if ('vibrate' in navigator) navigator.vibrate(pattern);
}

export function errorMessage(t: TFunction, err: unknown): string {
  const code = err instanceof ApiError ? err.code : 'generic';
  const key = `errors.${code}`;
  const translated = t(key);
  return translated === key ? t('errors.generic') : translated;
}
