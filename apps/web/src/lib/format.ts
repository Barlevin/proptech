import { currentLocale } from '../i18n';

const intlLocale = () => (currentLocale() === 'he' ? 'he-IL' : 'en-IL');

export function formatPrice(value: number | null | undefined, opts: { compact?: boolean } = {}): string {
  if (value == null) return '—';
  return new Intl.NumberFormat(intlLocale(), {
    style: 'currency',
    currency: 'ILS',
    maximumFractionDigits: opts.compact && value >= 1_000_000 ? 2 : 0,
    notation: opts.compact && value >= 100_000 ? 'compact' : 'standard',
  }).format(value);
}

export function formatNumber(value: number | null | undefined): string {
  if (value == null) return '—';
  return new Intl.NumberFormat(intlLocale(), { maximumFractionDigits: 1 }).format(value);
}

export function formatDate(iso: string | Date, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }) {
  return new Intl.DateTimeFormat(intlLocale(), opts).format(typeof iso === 'string' ? new Date(iso) : iso);
}

export function formatPhone(e164: string | null | undefined): string {
  if (!e164) return '—';
  const local = e164.replace(/^\+972/, '0');
  return local.length === 10 ? `${local.slice(0, 3)}-${local.slice(3)}` : local;
}

export function whatsappLink(e164: string, text: string) {
  return `https://wa.me/${e164.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`;
}

export function mapsLink(lat: number, lng: number) {
  return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
}

export function initials(name: string | null | undefined) {
  if (!name) return '?';
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('');
}
