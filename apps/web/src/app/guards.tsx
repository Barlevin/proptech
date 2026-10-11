import { Navigate, Outlet, useLocation } from 'react-router-dom';
import type { Role } from '@proptech/shared';
import { FullScreenLoader } from '../design';
import { homePathFor, useSession } from '../stores/session';

export function RequireAuth() {
  const { status } = useSession();
  const location = useLocation();
  if (status === 'loading') return <FullScreenLoader />;
  if (status === 'anonymous') return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <Outlet />;
}

/** Also sends users who haven't finished onboarding (name + role) to /welcome. */
export function RequireRole({ roles }: { roles: Role[] }) {
  const user = useSession((s) => s.user);
  if (!user) return <FullScreenLoader />;
  if (!user.role || !user.fullName) return <Navigate to="/welcome" replace />;
  if (!roles.includes(user.role)) return <Navigate to={homePathFor(user)} replace />;
  return <Outlet />;
}

export function PublicOnly() {
  const { status, user } = useSession();
  if (status === 'loading') return <FullScreenLoader />;
  if (status === 'authenticated' && user) return <Navigate to={homePathFor(user)} replace />;
  return <Outlet />;
}
