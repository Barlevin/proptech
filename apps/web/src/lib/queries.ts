import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { CityDto } from '@proptech/shared';
import { api } from './api';

export function useCities() {
  return useQuery({
    queryKey: ['cities'],
    queryFn: () => api<CityDto[]>('/geo/cities'),
    staleTime: Infinity,
  });
}

/** Returns a function that picks the Hebrew or English name of a city/street for the current language. */
export function useLocalizedName() {
  const { i18n } = useTranslation();
  return (item: { nameHe: string; nameEn: string } | null | undefined) =>
    item ? (i18n.language === 'en' ? item.nameEn : item.nameHe) : '';
}
