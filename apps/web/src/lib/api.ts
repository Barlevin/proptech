import type { AuthResponse } from '@proptech/shared';
import { useSession } from '../stores/session';

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    public details?: unknown,
  ) {
    super(code);
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  form?: FormData;
  /** Skip the automatic refresh-and-retry on 401 (used by the auth endpoints themselves). */
  noRefresh?: boolean;
}

let refreshing: Promise<AuthResponse | null> | null = null;

/** Exchanges the httpOnly refresh cookie for a new access token. Concurrent callers share one request. */
export function refreshSession(): Promise<AuthResponse | null> {
  refreshing ??= fetch('/api/auth/refresh', { method: 'POST', credentials: 'include' })
    .then(async (res) => (res.ok ? ((await res.json()) as AuthResponse) : null))
    .catch(() => null)
    .then((session) => {
      if (session) useSession.getState().setSession(session.accessToken, session.user);
      else useSession.getState().clear();
      return session;
    })
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

async function send(path: string, opts: RequestOptions): Promise<Response> {
  const headers: Record<string, string> = {};
  const token = useSession.getState().accessToken;
  if (token) {
    headers.Authorization = `Bearer ${token}`;
    headers['X-Access-Token'] = token;
  }
  // Some hosting proxies parse and swallow `application/json` bodies; a vendor +json type passes through intact.
  if (opts.body !== undefined) headers['Content-Type'] = 'application/vnd.homematch+json';

  return fetch(`/api${path}`, {
    method: opts.method ?? 'GET',
    headers,
    credentials: 'include',
    body: opts.form ?? (opts.body !== undefined ? JSON.stringify(opts.body) : undefined),
  });
}

export async function api<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  let res: Response;
  try {
    res = await send(path, opts);
    if (res.status === 401 && !opts.noRefresh && useSession.getState().accessToken) {
      if (await refreshSession()) res = await send(path, opts);
    }
  } catch {
    throw new ApiError(0, 'network');
  }

  if (!res.ok) {
    const payload = (await res.json().catch(() => ({}))) as { error?: string; details?: unknown };
    throw new ApiError(res.status, payload.error ?? 'generic', payload.details);
  }
  return (res.status === 204 ? undefined : await res.json()) as T;
}
