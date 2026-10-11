import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { PropertyDraft, PropertyDto, StreetDto, ValuationResult } from '@proptech/shared';
import { api } from '../../lib/api';

export function useMyProperties() {
  return useQuery({ queryKey: ['properties', 'mine'], queryFn: () => api<PropertyDto[]>('/properties/mine') });
}

export function useProperty(id: string | undefined) {
  return useQuery({
    queryKey: ['property', id],
    queryFn: () => api<PropertyDto>(`/properties/${id}`),
    enabled: Boolean(id),
  });
}

export function useStreets(cityId: number | undefined, q: string) {
  return useQuery({
    queryKey: ['streets', cityId, q],
    queryFn: () => api<StreetDto[]>(`/geo/streets?cityId=${cityId}&q=${encodeURIComponent(q)}`),
    enabled: Boolean(cityId),
    staleTime: 5 * 60_000,
    placeholderData: (prev) => prev,
  });
}

export function usePropertyMutations(id: string | undefined) {
  const queryClient = useQueryClient();
  const store = (p: PropertyDto) => {
    queryClient.setQueryData(['property', p.id], p);
    void queryClient.invalidateQueries({ queryKey: ['properties', 'mine'] });
  };

  return {
    create: useMutation({
      mutationFn: (body: PropertyDraft) => api<PropertyDto>('/properties', { method: 'POST', body }),
      onSuccess: store,
    }),
    update: useMutation({
      mutationFn: (body: PropertyDraft) => api<PropertyDto>(`/properties/${id}`, { method: 'PATCH', body }),
      onSuccess: store,
    }),
    upload: useMutation({
      mutationFn: (files: File[]) => {
        const form = new FormData();
        files.forEach((f) => form.append('images', f));
        return api<PropertyDto>(`/properties/${id}/images`, { method: 'POST', form });
      },
      onSuccess: store,
    }),
    removeImage: useMutation({
      mutationFn: (imageId: string) => api<PropertyDto>(`/properties/${id}/images/${imageId}`, { method: 'DELETE' }),
      onSuccess: store,
    }),
    reorder: useMutation({
      mutationFn: (ids: string[]) => api<PropertyDto>(`/properties/${id}/images/order`, { method: 'PUT', body: { ids } }),
      onSuccess: store,
    }),
    valuate: useMutation({
      mutationFn: () => api<{ valuation: ValuationResult | null }>(`/properties/${id}/valuation`, { method: 'POST' }),
      onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['property', id] }),
    }),
    publish: useMutation({
      mutationFn: () => api<PropertyDto>(`/properties/${id}/publish`, { method: 'POST' }),
      onSuccess: store,
    }),
  };
}
