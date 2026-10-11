import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink, Navigate, Route, Routes } from 'react-router-dom';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Banknote, Building2, Heart, Inbox, Search, ShieldBan, ShieldCheck, TrendingUp, Users } from 'lucide-react';
import { toast } from 'sonner';
import type { AdminKpisDto, Paginated, PaymentDto, PropertyDto, PropertyStatus } from '@proptech/shared';
import { PROPERTY_STATUSES } from '@proptech/shared';
import { Avatar, Badge, BarChart, Button, Chip, EmptyState, Input, Page, PageHeader, Segmented, Skeleton, StatCard } from '../../design';
import { api } from '../../lib/api';
import { formatDate, formatNumber, formatPhone, formatPrice } from '../../lib/format';
import { useLocalizedName } from '../../lib/queries';
import { cn, errorMessage } from '../../lib/utils';

const PAGE_SIZE = 20;

type AdminUser = {
  id: string;
  role: 'seller' | 'buyer' | 'admin' | null;
  fullName: string | null;
  phone: string | null;
  email: string | null;
  isBlocked: boolean;
  createdAt: string;
  lastLoginAt: string | null;
  propertyCount: number;
  swipeCount: number;
};
type AdminProperty = PropertyDto & { seller: { fullName: string | null; phone: string | null }; swipeCount: number };
type AdminMatch = {
  id: string;
  createdAt: string;
  paidAccess: boolean;
  paidAmount: number | null;
  buyer: { fullName: string | null; phone: string | null };
  property: { id: string; address: string; askingPrice: number | null };
  seller: { fullName: string | null };
};
type AdminPayment = PaymentDto & { user: { fullName: string | null; phone: string | null } };

const STATUS_TONE: Record<PropertyStatus, 'neutral' | 'amber' | 'mint' | 'ink' | 'coral'> = {
  draft: 'neutral',
  pending: 'amber',
  active: 'mint',
  sold: 'ink',
  rejected: 'coral',
};

export default function AdminPage() {
  const { t } = useTranslation();
  const tabs = [
    { to: '/admin', label: t('admin.tabs.overview'), end: true },
    { to: '/admin/users', label: t('admin.tabs.users') },
    { to: '/admin/properties', label: t('admin.tabs.properties') },
    { to: '/admin/leads', label: t('admin.tabs.leads') },
  ];

  return (
    <Page withNav>
      <PageHeader title={t('admin.title')} />
      <nav className="no-scrollbar sticky top-0 z-20 -mt-1 flex gap-2 overflow-x-auto bg-surface/90 px-5 py-2 backdrop-blur">
        {tabs.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            end={tab.end}
            className={({ isActive }) =>
              cn(
                'shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition',
                isActive ? 'bg-ink-900 text-white shadow-soft' : 'bg-white text-ink-600 hover:bg-ink-50',
              )
            }
          >
            {tab.label}
          </NavLink>
        ))}
      </nav>
      <div className="px-5 pt-3">
        <Routes>
          <Route index element={<Overview />} />
          <Route path="users" element={<UsersTab />} />
          <Route path="properties" element={<PropertiesTab />} />
          <Route path="leads" element={<LeadsTab />} />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Routes>
      </div>
    </Page>
  );
}

function Overview() {
  const { t } = useTranslation();
  const kpis = useQuery({ queryKey: ['admin', 'kpis'], queryFn: () => api<AdminKpisDto>('/admin/kpis') });

  if (kpis.isPending)
    return (
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-24 rounded-3xl" />
        ))}
      </div>
    );
  if (kpis.isError) return <ErrorState error={kpis.error} onRetry={() => void kpis.refetch()} />;

  const k = kpis.data;
  const funnel = [
    { label: t('admin.kpis.likes'), value: k.likes, className: 'bg-coral-500' },
    { label: t('admin.kpis.paidLeads'), value: k.paidLeads, className: 'bg-mint-500' },
    { label: t('admin.funnelPasses'), value: k.passes, className: 'bg-ink-200' },
  ];
  const funnelMax = Math.max(1, ...funnel.map((f) => f.value));

  return (
    <div className="space-y-4 pb-4 lg:grid lg:grid-cols-2 lg:gap-4 lg:space-y-0">
      <div className="grid grid-cols-2 gap-3 lg:col-span-2 lg:grid-cols-3">
        <StatCard label={t('admin.kpis.revenue')} value={formatPrice(k.revenue)} icon={<Banknote className="size-5" />} tone="mint" />
        <StatCard label={t('admin.kpis.paidLeads')} value={formatNumber(k.paidLeads)} icon={<Heart className="size-5" />} tone="coral" />
        <StatCard label={t('admin.kpis.users')} value={formatNumber(k.users.total)} icon={<Users className="size-5" />} />
        <StatCard label={t('admin.kpis.active')} value={formatNumber(k.properties.active)} icon={<Building2 className="size-5" />} />
        <StatCard label={t('admin.kpis.conversion')} value={`${k.likeToPaidPct}%`} icon={<TrendingUp className="size-5" />} tone="amber" />
        <StatCard label={t('admin.kpis.pending')} value={formatNumber(k.properties.pending)} icon={<Inbox className="size-5" />} tone="amber" />
      </div>

      <section className="rounded-3xl bg-white p-5 shadow-soft">
        <div className="mb-4 flex items-baseline justify-between">
          <h2 className="font-bold">{t('admin.revenue30d')}</h2>
          <span className="tabular text-sm font-semibold text-ink-500">
            {formatPrice(k.revenueSeries.reduce((s, d) => s + d.revenue, 0))}
          </span>
        </div>
        <BarChart data={k.revenueSeries.map((d) => ({ label: formatDate(d.date), value: d.revenue }))} format={(v) => formatPrice(v)} />
      </section>

      <section className="rounded-3xl bg-white p-5 shadow-soft">
        <h2 className="mb-4 font-bold">{t('admin.funnel')}</h2>
        <div className="space-y-3">
          {funnel.map((f) => (
            <div key={f.label}>
              <div className="mb-1 flex justify-between text-sm">
                <span className="font-semibold text-ink-700">{f.label}</span>
                <span className="tabular font-bold">{formatNumber(f.value)}</span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-ink-50">
                <div className={cn('h-full rounded-full transition-all duration-700', f.className)} style={{ width: `${(f.value / funnelMax) * 100}%` }} />
              </div>
            </div>
          ))}
        </div>
        <div className="mt-5 grid grid-cols-3 gap-2 border-t border-line pt-4 text-center">
          <MiniStat label={t('admin.kpis.sellers')} value={k.users.sellers} />
          <MiniStat label={t('admin.kpis.buyers')} value={k.users.buyers} />
          <MiniStat label={t('admin.kpis.new7d')} value={k.users.newLast7d} />
        </div>
      </section>

      <section className="rounded-3xl bg-white p-5 shadow-soft lg:col-span-2">
        <h2 className="mb-3 font-bold">{t('admin.byStatus')}</h2>
        <div className="flex flex-wrap gap-2">
          {PROPERTY_STATUSES.map((s) => (
            <Badge key={s} tone={STATUS_TONE[s]} className="px-3 py-1.5 text-[13px]">
              {t(`dashboard.status.${s}`)} · {k.properties[s]}
            </Badge>
          ))}
        </div>
      </section>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <p className="tabular text-xl font-black">{formatNumber(value)}</p>
      <p className="text-xs text-ink-500">{label}</p>
    </div>
  );
}

function useDebounced<T>(value: T, ms = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return debounced;
}

function UsersTab() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [q, setQ] = useState('');
  const [role, setRole] = useState<'all' | 'seller' | 'buyer' | 'admin'>('all');
  const [page, setPage] = useState(1);
  const search = useDebounced(q.trim());

  useEffect(() => setPage(1), [search, role]);

  const params = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
  if (search) params.set('q', search);
  if (role !== 'all') params.set('role', role);
  const users = useQuery({
    queryKey: ['admin', 'users', search, role, page],
    queryFn: () => api<Paginated<AdminUser>>(`/admin/users?${params}`),
    placeholderData: keepPreviousData,
  });

  const toggleBlock = useMutation({
    mutationFn: (u: AdminUser) => api(`/admin/users/${u.id}`, { method: 'PATCH', body: { isBlocked: !u.isBlocked } }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['admin', 'users'] }),
    onError: (err) => toast.error(errorMessage(t, err)),
  });

  return (
    <div className="space-y-3 pb-4">
      <Input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={t('admin.searchUsers')}
        aria-label={t('admin.searchUsers')}
        adornment={<Search className="size-4" />}
        type="search"
      />
      <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5">
        {(['all', 'buyer', 'seller', 'admin'] as const).map((r) => (
          <Chip key={r} selected={role === r} onClick={() => setRole(r)}>
            {t(`admin.roles.${r}`)}
          </Chip>
        ))}
      </div>

      <ListState query={users} isEmpty={users.data?.items.length === 0}>
        <ul className="divide-y divide-line overflow-hidden rounded-3xl bg-white shadow-soft">
          {users.data?.items.map((u) => (
            <li key={u.id} className={cn('flex items-center gap-3 p-4', u.isBlocked && 'bg-coral-50/50')}>
              <Avatar name={u.fullName ?? '?'} className="size-11" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="truncate font-semibold">{u.fullName ?? '—'}</p>
                  <Badge tone={u.role === 'admin' ? 'ink' : u.role === 'seller' ? 'amber' : 'neutral'}>
                    {t(`admin.roleName.${u.role ?? 'none'}`)}
                  </Badge>
                  {u.isBlocked && <Badge tone="coral">{t('admin.blocked')}</Badge>}
                </div>
                <p className="mt-0.5 truncate text-sm text-ink-500" dir="ltr">
                  {formatPhone(u.phone)}
                  {u.email && ` · ${u.email}`}
                </p>
                <p className="mt-0.5 text-xs text-ink-400">
                  {u.role === 'seller' ? `${t('admin.listings')}: ${u.propertyCount}` : `${t('admin.swipes')}: ${u.swipeCount}`}
                  {u.lastLoginAt && ` · ${t('admin.lastLogin')}: ${formatDate(u.lastLoginAt)}`}
                </p>
              </div>
              {u.role !== 'admin' && (
                <Button
                  size="sm"
                  variant={u.isBlocked ? 'secondary' : 'danger'}
                  icon={u.isBlocked ? <ShieldCheck className="size-4" /> : <ShieldBan className="size-4" />}
                  loading={toggleBlock.isPending && toggleBlock.variables?.id === u.id}
                  onClick={() => toggleBlock.mutate(u)}
                >
                  {u.isBlocked ? t('admin.unblock') : t('admin.block')}
                </Button>
              )}
            </li>
          ))}
        </ul>
        <Pager page={page} total={users.data?.total ?? 0} onChange={setPage} />
      </ListState>
    </div>
  );
}

function PropertiesTab() {
  const { t } = useTranslation();
  const localized = useLocalizedName();
  const qc = useQueryClient();
  const [status, setStatus] = useState<PropertyStatus | 'all'>('pending');
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [status]);

  const params = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
  if (status !== 'all') params.set('status', status);
  const properties = useQuery({
    queryKey: ['admin', 'properties', status, page],
    queryFn: () => api<Paginated<AdminProperty>>(`/admin/properties?${params}`),
    placeholderData: keepPreviousData,
  });

  const setPropertyStatus = useMutation({
    mutationFn: ({ id, next }: { id: string; next: PropertyStatus }) =>
      api(`/admin/properties/${id}/status`, { method: 'PATCH', body: { status: next } }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'properties'] });
      void qc.invalidateQueries({ queryKey: ['admin', 'kpis'] });
    },
    onError: (err) => toast.error(errorMessage(t, err)),
  });

  const actionsFor = (p: AdminProperty): { next: PropertyStatus; label: string; variant: 'success' | 'danger' | 'secondary' }[] => {
    switch (p.status) {
      case 'pending':
        return [
          { next: 'active', label: t('admin.approve'), variant: 'success' },
          { next: 'rejected', label: t('admin.reject'), variant: 'danger' },
        ];
      case 'active':
        return [{ next: 'draft', label: t('admin.suspend'), variant: 'secondary' }];
      case 'rejected':
        return [{ next: 'active', label: t('admin.approve'), variant: 'success' }];
      default:
        return [];
    }
  };

  return (
    <div className="space-y-3 pb-4">
      <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5">
        {(['all', ...PROPERTY_STATUSES] as const).map((s) => (
          <Chip key={s} selected={status === s} onClick={() => setStatus(s)}>
            {s === 'all' ? t('common.all') : t(`dashboard.status.${s}`)}
          </Chip>
        ))}
      </div>

      <ListState query={properties} isEmpty={properties.data?.items.length === 0}>
        <ul className="space-y-3 lg:grid lg:grid-cols-2 lg:gap-4 lg:space-y-0">
          {properties.data?.items.map((p) => (
            <li key={p.id} className="overflow-hidden rounded-3xl bg-white shadow-soft">
              <div className="flex gap-3 p-3">
                <div className="size-20 shrink-0 overflow-hidden rounded-2xl bg-ink-100">
                  {p.images[0] && <img src={p.images[0].url} alt="" loading="lazy" className="size-full object-cover" />}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="truncate font-semibold">
                      {p.streetName} {p.houseNumber}, {localized(p.city)}
                    </p>
                    <Badge tone={STATUS_TONE[p.status]} className="shrink-0">
                      {t(`dashboard.status.${p.status}`)}
                    </Badge>
                  </div>
                  <p className="mt-0.5 text-sm text-ink-500">
                    <span className="tabular font-semibold text-ink-800">{formatPrice(p.askingPrice)}</span> · {formatNumber(p.rooms)}{' '}
                    {t('common.roomsShort')} · {p.sqftBuilt} {t('common.sqm')}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-ink-400">
                    {t('admin.seller')}: {p.seller.fullName ?? '—'} · {t('admin.swipes')}: {p.swipeCount}
                  </p>
                </div>
              </div>
              {actionsFor(p).length > 0 && (
                <div className="flex gap-2 border-t border-line p-3">
                  {actionsFor(p).map((a) => (
                    <Button
                      key={a.next}
                      size="sm"
                      block
                      variant={a.variant}
                      loading={setPropertyStatus.isPending && setPropertyStatus.variables?.id === p.id && setPropertyStatus.variables.next === a.next}
                      onClick={() => setPropertyStatus.mutate({ id: p.id, next: a.next })}
                    >
                      {a.label}
                    </Button>
                  ))}
                </div>
              )}
            </li>
          ))}
        </ul>
        <Pager page={page} total={properties.data?.total ?? 0} onChange={setPage} />
      </ListState>
    </div>
  );
}

function LeadsTab() {
  const { t } = useTranslation();
  const [view, setView] = useState<'matches' | 'payments'>('matches');
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [view]);
  const query = `?page=${page}&pageSize=${PAGE_SIZE}`;

  const matches = useQuery({
    queryKey: ['admin', 'matches', page],
    queryFn: () => api<Paginated<AdminMatch>>(`/admin/matches${query}`),
    enabled: view === 'matches',
    placeholderData: keepPreviousData,
  });
  const payments = useQuery({
    queryKey: ['admin', 'payments', page],
    queryFn: () => api<Paginated<AdminPayment>>(`/admin/payments${query}`),
    enabled: view === 'payments',
    placeholderData: keepPreviousData,
  });

  return (
    <div className="space-y-3 pb-4">
      <Segmented
        value={view}
        onChange={setView}
        options={[
          { value: 'matches', label: t('admin.matches') },
          { value: 'payments', label: t('admin.payments') },
        ]}
      />

      {view === 'matches' ? (
        <ListState query={matches} isEmpty={matches.data?.items.length === 0}>
          <ul className="divide-y divide-line overflow-hidden rounded-3xl bg-white shadow-soft">
            {matches.data?.items.map((m) => (
              <li key={m.id} className="p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate font-semibold">{m.property.address}</p>
                  <Badge tone={m.paidAccess ? 'mint' : 'neutral'} className="shrink-0">
                    {m.paidAccess ? `${t('admin.paid')} · ${formatPrice(m.paidAmount)}` : t('admin.unpaid')}
                  </Badge>
                </div>
                <p className="mt-1 text-sm text-ink-500">
                  {t('admin.buyer')}: {m.buyer.fullName ?? formatPhone(m.buyer.phone)} → {t('admin.seller')}: {m.seller.fullName ?? '—'}
                </p>
                <p className="mt-0.5 text-xs text-ink-400">{formatDate(m.createdAt, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</p>
              </li>
            ))}
          </ul>
          <Pager page={page} total={matches.data?.total ?? 0} onChange={setPage} />
        </ListState>
      ) : (
        <ListState query={payments} isEmpty={payments.data?.items.length === 0}>
          <ul className="divide-y divide-line overflow-hidden rounded-3xl bg-white shadow-soft">
            {payments.data?.items.map((p) => (
              <li key={p.id} className="flex items-center gap-3 p-4">
                <Avatar name={p.user.fullName ?? '?'} className="size-10" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{p.user.fullName ?? formatPhone(p.user.phone)}</p>
                  <p className="text-xs text-ink-400">
                    {formatDate(p.createdAt, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} · {p.provider}
                  </p>
                </div>
                <div className="text-end">
                  <p className="tabular font-bold">{formatPrice(p.amount)}</p>
                  <Badge tone={p.status === 'succeeded' ? 'mint' : p.status === 'failed' ? 'coral' : 'amber'}>
                    {t(`admin.paymentStatus.${p.status}`)}
                  </Badge>
                </div>
              </li>
            ))}
          </ul>
          <Pager page={page} total={payments.data?.total ?? 0} onChange={setPage} />
        </ListState>
      )}
    </div>
  );
}

function ListState({
  query,
  isEmpty,
  children,
}: {
  query: { isPending: boolean; isError: boolean; error: unknown; refetch: () => unknown };
  isEmpty: boolean;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  if (query.isPending)
    return (
      <div className="space-y-2">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-20 rounded-3xl" />
        ))}
      </div>
    );
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  if (isEmpty) return <EmptyState icon={<Inbox className="size-7" />} title={t('admin.noResults')} />;
  return <>{children}</>;
}

function ErrorState({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <EmptyState
      icon={<Inbox className="size-7" />}
      title={t('common.somethingWrong')}
      description={errorMessage(t, error)}
      action={<Button onClick={onRetry}>{t('common.retry')}</Button>}
    />
  );
}

function Pager({ page, total, onChange }: { page: number; total: number; onChange: (page: number) => void }) {
  const { t } = useTranslation();
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  if (pages <= 1) return null;
  return (
    <div className="flex items-center justify-between pt-1">
      <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        {t('admin.prev')}
      </Button>
      <span className="tabular text-sm text-ink-500">
        {page} / {pages}
      </span>
      <Button size="sm" variant="secondary" disabled={page >= pages} onClick={() => onChange(page + 1)}>
        {t('admin.nextPage')}
      </Button>
    </div>
  );
}
