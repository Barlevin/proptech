import { useMutation, useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import type { CheckoutResponse, MatchDto } from '@proptech/shared';
import { ApiError, api } from '../../lib/api';
import { errorMessage } from '../../lib/utils';

export const useMatches = () => useQuery({ queryKey: ['matches'], queryFn: () => api<MatchDto[]>('/matches') });

export const useMatch = (id: string | undefined) =>
  useQuery({ queryKey: ['matches', id], queryFn: () => api<MatchDto>(`/matches/${id}`), enabled: !!id });

/** Opens a checkout session for a match and goes to the payment page. */
export function useUnlock() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  return useMutation({
    mutationFn: (matchId: string) => api<CheckoutResponse>(`/matches/${matchId}/checkout`, { method: 'POST' }),
    onSuccess: (res, matchId) => navigate(res.checkoutUrl, { state: { matchId } }),
    onError: (err, matchId) => {
      if (err instanceof ApiError && err.code === 'already_paid') {
        toast.info(t('pay.alreadyPaid'));
        navigate(`/matches/${matchId}`, { replace: true });
      } else toast.error(errorMessage(t, err));
    },
  });
}
