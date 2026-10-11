import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Heart, ShieldCheck, Sparkles } from 'lucide-react';
import { Logo } from '../design';

const PANEL_IMAGE = 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=1200&q=70&auto=format&fit=crop';

/** On desktop, places the auth form beside a brand panel; on mobile it renders the form alone. */
export function AuthLayout({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const points = [
    { icon: Sparkles, text: t('landing.how1Desc') },
    { icon: Heart, text: t('landing.how2Desc') },
    { icon: ShieldCheck, text: t('landing.how3Desc') },
  ];

  return (
    <div className="lg:grid lg:min-h-dvh lg:grid-cols-2">
      <aside className="bg-hero relative hidden overflow-hidden p-12 text-white lg:flex lg:flex-col">
        <img src={PANEL_IMAGE} alt="" className="absolute inset-0 size-full object-cover opacity-20" />
        <div className="absolute inset-0 bg-gradient-to-t from-ink-950/80 via-transparent to-transparent" />
        <div className="relative">
          <Logo light />
        </div>
        <div className="relative mt-auto max-w-md">
          <h2 className="whitespace-pre-line text-5xl font-black leading-[1.05] tracking-tight">{t('landing.title')}</h2>
          <p className="mt-4 text-lg leading-relaxed text-ink-200">{t('landing.subtitle')}</p>
          <ul className="mt-8 space-y-3">
            {points.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 text-ink-100">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white/10">
                  <Icon className="size-4.5 text-coral-300" />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>
      </aside>
      <div className="lg:flex lg:items-center lg:justify-center lg:px-10">{children}</div>
    </div>
  );
}
