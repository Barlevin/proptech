import { useEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '../../lib/api';

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;

interface GoogleId {
  initialize(config: { client_id: string; callback: (r: { credential: string }) => void; ux_mode?: string }): void;
  renderButton(el: HTMLElement, opts: Record<string, unknown>): void;
}
declare global {
  interface Window {
    google?: { accounts: { id: GoogleId } };
  }
}

let scriptPromise: Promise<void> | null = null;
function loadScript() {
  scriptPromise ??= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = () => resolve();
    s.onerror = reject;
    document.head.appendChild(s);
  });
  return scriptPromise;
}

/** Renders Google's official button. Hidden unless both the web and API sides are configured. */
export function GoogleButton({ onCredential }: { onCredential: (credential: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const { i18n } = useTranslation();
  const { data } = useQuery({
    queryKey: ['auth-config'],
    queryFn: () => api<{ googleEnabled: boolean }>('/auth/config'),
    enabled: Boolean(CLIENT_ID),
    staleTime: Infinity,
  });
  const enabled = Boolean(CLIENT_ID && data?.googleEnabled);

  useEffect(() => {
    if (!enabled || !ref.current) return;
    let cancelled = false;
    void loadScript().then(() => {
      if (cancelled || !ref.current || !window.google) return;
      window.google.accounts.id.initialize({ client_id: CLIENT_ID!, callback: (r) => onCredential(r.credential) });
      window.google.accounts.id.renderButton(ref.current, {
        theme: 'outline',
        size: 'large',
        shape: 'pill',
        width: ref.current.offsetWidth,
        locale: i18n.language,
        text: 'continue_with',
      });
    });
    return () => {
      cancelled = true;
    };
  }, [enabled, i18n.language, onCredential]);

  if (!enabled) return null;
  return <div ref={ref} className="flex h-11 w-full justify-center" />;
}

export const googleSignInAvailable = Boolean(CLIENT_ID);
