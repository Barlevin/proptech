import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Lock, Mail, MapPin, MessageCircle, Navigation, Phone } from 'lucide-react';
import { LEAD_PRICE_ILS, type MatchDto } from '@proptech/shared';
import { Avatar, BackButton, Button, FullScreenLoader, Page, SectionTitle } from '../../design';
import { formatPhone, formatPrice, mapsLink, whatsappLink } from '../../lib/format';
import { useLocalizedName } from '../../lib/queries';
import { cn } from '../../lib/utils';
import { PropertyFacts } from '../swipe/PropertyFacts';
import { useMatch, useUnlock } from './api';

export default function MatchDetailPage() {
  const { t } = useTranslation();
  const { id } = useParams();
  const match = useMatch(id);
  const localized = useLocalizedName();
  const [photo, setPhoto] = useState(0);
  const gallery = useRef<HTMLDivElement>(null);

  if (match.isPending) return <FullScreenLoader />;
  if (match.isError) return <Navigate to="/matches" replace />;

  const m = match.data;
  const p = m.property;

  return (
    <Page withNav className="bg-surface lg:grid lg:grid-cols-2 lg:items-start lg:gap-8 lg:px-9 lg:pt-8">
      <div className="relative h-[46vh] min-h-72 overflow-hidden bg-ink-900 lg:sticky lg:top-8 lg:h-[calc(100dvh-4rem)] lg:rounded-[2rem] lg:shadow-lift">
        <div
          ref={gallery}
          className="no-scrollbar flex size-full snap-x snap-mandatory overflow-x-auto"
          onScroll={(e) => {
            const el = e.currentTarget;
            setPhoto(Math.round(Math.abs(el.scrollLeft) / el.clientWidth));
          }}
        >
          {p.images.map((src) => (
            <img key={src} src={src} alt="" className="size-full shrink-0 snap-center object-cover" />
          ))}
        </div>
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink-950/80 via-transparent to-ink-950/30" />
        <BackButton to="/matches" className="absolute start-4 top-[calc(env(safe-area-inset-top)+0.75rem)] bg-white/90 shadow-soft backdrop-blur" />
        {p.images.length > 1 && (
          <div className="absolute inset-x-0 top-[calc(env(safe-area-inset-top)+1.6rem)] flex justify-center gap-1.5" dir="ltr">
            {p.images.map((src, i) => (
              <button
                key={src}
                type="button"
                aria-label={`${i + 1} / ${p.images.length}`}
                onClick={() => gallery.current?.children[i]?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' })}
                className={cn('h-1.5 rounded-full bg-white transition-all lg:h-2', i === photo ? 'w-5 lg:w-7' : 'w-1.5 opacity-50 hover:opacity-90 lg:w-2')}
              />
            ))}
          </div>
        )}
        <div className="absolute inset-x-0 bottom-0 p-5 text-white">
          <p className="tabular text-3xl font-black">
            {formatPrice(p.askingPrice)}
            {p.dealType === 'rent' && <span className="ms-1 text-sm font-medium text-ink-200">{t('common.perMonth')}</span>}
          </p>
          <p className="mt-1 flex items-center gap-1.5 font-semibold">
            <MapPin className="size-4 text-coral-400" />
            {m.fullAddress ?? `${p.streetName}, ${localized(p.city)}`}
          </p>
        </div>
      </div>

      <div className="relative -mt-4 space-y-4 rounded-t-[2rem] bg-surface px-5 pt-5 lg:mt-0 lg:rounded-none lg:px-0 lg:pt-0">
        {m.paidAccess ? <ContactCard match={m} /> : <LockedCard matchId={m.id} />}

        <section className="rounded-3xl bg-white p-5 shadow-soft">
          <SectionTitle>{t('matches.aboutProperty')}</SectionTitle>
          <PropertyFacts card={p} />
        </section>
      </div>
    </Page>
  );
}

function ContactCard({ match }: { match: MatchDto }) {
  const { t } = useTranslation();
  const seller = match.seller!;
  const name = seller.fullName ?? t('matches.contactOwner');

  const actions = [
    seller.phone && { href: `tel:${seller.phone}`, icon: Phone, label: t('matches.call'), className: 'bg-ink-900 text-white' },
    seller.phone && {
      href: whatsappLink(seller.phone, t('matches.whatsappText')),
      icon: MessageCircle,
      label: t('matches.whatsapp'),
      className: 'bg-[#25d366] text-white',
      external: true,
    },
    seller.email && { href: `mailto:${seller.email}`, icon: Mail, label: t('matches.email'), className: 'bg-ink-50 text-ink-800' },
  ].filter(Boolean) as { href: string; icon: typeof Phone; label: string; className: string; external?: boolean }[];

  return (
    <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="rounded-3xl bg-white p-5 shadow-soft">
      <p className="text-xs font-bold uppercase tracking-wide text-mint-600">{t('matches.contactOwner')}</p>
      <div className="mt-3 flex items-center gap-3">
        <Avatar name={name} className="size-14 text-lg" />
        <div className="min-w-0">
          <p className="truncate text-lg font-bold">{name}</p>
          <p className="text-ink-500 tabular" dir="ltr">
            {formatPhone(seller.phone)}
          </p>
        </div>
      </div>
      <div className={cn('mt-4 grid gap-2', actions.length === 3 ? 'grid-cols-3' : 'grid-cols-2')}>
        {actions.map(({ href, icon: Icon, label, className, external }) => (
          <a
            key={label}
            href={href}
            {...(external && { target: '_blank', rel: 'noreferrer' })}
            className={cn('flex flex-col items-center gap-1.5 rounded-2xl py-3 text-sm font-semibold transition active:scale-95', className)}
          >
            <Icon className="size-5" />
            {label}
          </a>
        ))}
      </div>
      {match.fullAddress && match.geo && (
        <a
          href={mapsLink(match.geo.lat, match.geo.lng)}
          target="_blank"
          rel="noreferrer"
          className="mt-3 flex items-center gap-3 rounded-2xl border border-line p-3 transition hover:bg-ink-50"
        >
          <span className="flex size-10 items-center justify-center rounded-xl bg-coral-50 text-coral-600">
            <Navigation className="size-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-xs text-ink-500">{t('matches.fullAddress')}</span>
            <span className="block font-semibold leading-snug">{match.fullAddress}</span>
          </span>
          <span className="text-sm font-semibold text-coral-600">{t('matches.openMaps')}</span>
        </a>
      )}
    </motion.section>
  );
}

function LockedCard({ matchId }: { matchId: string }) {
  const { t } = useTranslation();
  const unlock = useUnlock();
  return (
    <section className="relative min-h-60 overflow-hidden rounded-3xl bg-white p-5 shadow-soft">
      <div className="pointer-events-none select-none blur-[5px]" aria-hidden>
        <div className="flex items-center gap-3">
          <div className="size-14 rounded-full bg-ink-100" />
          <div className="space-y-2">
            <div className="h-4 w-32 rounded-full bg-ink-200" />
            <div className="h-3 w-24 rounded-full bg-ink-100" />
          </div>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-16 rounded-2xl bg-ink-50" />
          ))}
        </div>
      </div>
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-white/60 p-5 text-center backdrop-blur-[2px]">
        <span className="flex size-11 items-center justify-center rounded-full bg-ink-900 text-white">
          <Lock className="size-5" />
        </span>
        <p className="max-w-60 text-sm font-semibold text-ink-700">{t('matches.lockedHint')}</p>
        <Button loading={unlock.isPending} onClick={() => unlock.mutate(matchId)} className="shadow-glow">
          {t('matches.unlockCta', { price: LEAD_PRICE_ILS })}
        </Button>
      </div>
    </section>
  );
}
