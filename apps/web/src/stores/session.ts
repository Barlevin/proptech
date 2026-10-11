import { create } from 'zustand';
import type { UserDto } from '@proptech/shared';

/** Role picked on the landing page, used to preselect it during onboarding. */
export const INTENDED_ROLE_KEY = 'hm_intended_role';

type Status = 'loading' | 'authenticated' | 'anonymous';

interface SessionState {
  status: Status;
  accessToken: string | null;
  user: UserDto | null;
  setSession: (accessToken: string, user: UserDto) => void;
  setUser: (user: UserDto) => void;
  clear: () => void;
}

/** The access token lives only in memory; the refresh token is an httpOnly cookie. */
export const useSession = create<SessionState>((set) => ({
  status: 'loading',
  accessToken: null,
  user: null,
  setSession: (accessToken, user) => set({ accessToken, user, status: 'authenticated' }),
  setUser: (user) => set({ user }),
  clear: () => set({ accessToken: null, user: null, status: 'anonymous' }),
}));

export function homePathFor(user: UserDto): string {
  if (!user.role || !user.fullName) return '/welcome';
  if (user.role === 'admin') return '/admin';
  if (user.role === 'seller') return user.propertyCount > 0 ? '/seller' : '/sell/new';
  return user.hasPreferences ? '/discover' : '/preferences';
}
