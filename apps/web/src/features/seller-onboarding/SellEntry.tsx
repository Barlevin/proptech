import { Navigate } from 'react-router-dom';
import { FullScreenLoader } from '../../design';
import { useMyProperties } from './api';

/** "My home" tab: edit the latest listing, or start a new one. */
export default function SellEntry() {
  const { data, isLoading } = useMyProperties();
  if (isLoading) return <FullScreenLoader />;
  const latest = data?.[0];
  return <Navigate to={latest ? `/sell/${latest.id}/edit` : '/sell/new'} replace />;
}
