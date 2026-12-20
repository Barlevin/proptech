import { useQuery } from '@tanstack/react-query';
import type { InterestedBuyerDto, NearbyDealsDto, PropertyStatsDto } from '@proptech/shared';
import { api } from '../../lib/api';

export function usePropertyStats(id: string | undefined, enabled = true) {
  return useQuery({
    queryKey: ['property', id, 'stats'],
    queryFn: () => api<PropertyStatsDto>(`/properties/${id}/stats`),
    enabled: Boolean(id) && enabled,
  });
}

export function useNearbyDeals(id: string | undefined, enabled = true) {
  return useQuery({
    queryKey: ['property', id, 'nearby-deals'],
    queryFn: () => api<NearbyDealsDto>(`/properties/${id}/nearby-deals`),
    enabled: Boolean(id) && enabled,
  });
}

export function useInterestedBuyers(id: string | undefined, enabled = true) {
  return useQuery({
    queryKey: ['property', id, 'interested'],
    queryFn: () => api<InterestedBuyerDto[]>(`/properties/${id}/interested`),
    enabled: Boolean(id) && enabled,
  });
}
