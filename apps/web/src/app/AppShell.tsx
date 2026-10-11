import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import {
  Compass,
  Heart,
  Home,
  LayoutDashboard,
  ShieldCheck,
  SlidersHorizontal,
  UserRound,
  type LucideIcon,
} from 'lucide-react';
import { useSession } from '../stores/session';
import { cn } from '../lib/utils';
import { Avatar, Logo } from '../design';
import { DemoBadge } from '../components/DemoBadge';
import { LanguageToggle } from '../components/LanguageToggle';

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  match?: string[];
}

function useNavItems(): NavItem[] {
  const { t } = useTranslation();
  const role = useSession((s) => s.user?.role);
  if (role === 'buyer') {
    return [
      { to: '/discover', label: t('nav.discover'), icon: Compass },
      { to: '/matches', label: t('nav.matches'), icon: Heart, match: ['/matches', '/match', '/pay'] },
      { to: '/preferences', label: t('nav.preferences'), icon: SlidersHorizontal },
      { to: '/profile', label: t('nav.profile'), icon: UserRound },
    ];
  }
  if (role === 'seller') {
    return [
      { to: '/seller', label: t('nav.dashboard'), icon: LayoutDashboard },
      { to: '/sell', label: t('nav.listing'), icon: Home },
      { to: '/profile', label: t('nav.profile'), icon: UserRound },
    ];
  }
  return [
    { to: '/admin', label: t('nav.admin'), icon: ShieldCheck },
    { to: '/profile', label: t('nav.profile'), icon: UserRound },
  ];
}

function BottomNav() {
  const items = useNavItems();
  const { pathname } = useLocation();
  const isActive = (item: NavItem) =>
    (item.match ?? [item.to]).some((p) => pathname === p || pathname.startsWith(`${p}/`));

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 px-4 pb-safe lg:hidden" aria-label="Main">
      <div className="glass mx-auto flex max-w-md items-center justify-around rounded-[1.75rem] border border-white/70 p-1.5 shadow-lift">
        {items.map((item) => {
          const active = isActive(item);
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={cn(
                'relative flex h-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-[1.375rem] text-[11px] font-semibold transition-colors',
                active ? 'text-white' : 'text-ink-500',
              )}
            >
              {active && (
                <motion.span
                  layoutId="nav-pill"
                  className="absolute inset-0 -z-10 rounded-[1.375rem] bg-ink-900"
                  transition={{ type: 'spring', stiffness: 480, damping: 36 }}
                />
              )}
              <Icon className="size-5" strokeWidth={active ? 2.4 : 2} />
              {item.label}
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}

function SideNav() {
  const { t } = useTranslation();
  const items = useNavItems();
  const user = useSession((s) => s.user);
  const { pathname } = useLocation();
  const isActive = (item: NavItem) =>
    (item.match ?? [item.to]).some((p) => pathname === p || pathname.startsWith(`${p}/`));

  return (
    <aside className="fixed inset-y-0 start-0 z-40 hidden w-64 flex-col border-e border-line/70 bg-white/80 px-4 py-7 backdrop-blur lg:flex">
      <Link to="/" className="flex items-center gap-2.5 px-3">
        <Logo />
        <DemoBadge />
      </Link>
      <nav className="mt-10 flex flex-col gap-1" aria-label="Main">
        {items.map((item) => {
          const active = isActive(item);
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={cn(
                'relative flex h-12 items-center gap-3 rounded-2xl px-4 text-[15px] font-semibold transition-colors',
                active ? 'text-white' : 'text-ink-600 hover:bg-ink-50 hover:text-ink-900',
              )}
            >
              {active && (
                <motion.span
                  layoutId="side-nav-pill"
                  className="absolute inset-0 -z-10 rounded-2xl bg-ink-900 shadow-soft"
                  transition={{ type: 'spring', stiffness: 480, damping: 36 }}
                />
              )}
              <Icon className="size-5" strokeWidth={active ? 2.4 : 2} />
              {item.label}
            </NavLink>
          );
        })}
      </nav>
      <div className="mt-auto space-y-4">
        <LanguageToggle className="w-full justify-center border border-line shadow-none" />
        {user && (
          <Link to="/profile" className="flex items-center gap-3 rounded-2xl p-2 transition-colors hover:bg-ink-50">
            <Avatar name={user.fullName ?? ''} className="size-10" />
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-ink-900">{user.fullName}</p>
              <p className="text-xs text-ink-500">{user.role ? t(`admin.roleName.${user.role}`) : ''}</p>
            </div>
          </Link>
        )}
      </div>
    </aside>
  );
}

export function AppShell() {
  return (
    <>
      <SideNav />
      <div className="lg:ps-64">
        <Outlet />
      </div>
      <BottomNav />
    </>
  );
}
