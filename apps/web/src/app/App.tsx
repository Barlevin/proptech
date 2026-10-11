import { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { useTranslation } from 'react-i18next';
import { refreshSession, ApiError } from '../lib/api';
import { FullScreenLoader } from '../design';
import { AppShell } from './AppShell';
import { PublicOnly, RequireAuth, RequireRole } from './guards';

const Landing = lazy(() => import('../features/landing/LandingPage'));
const Login = lazy(() => import('../features/auth/LoginPage'));
const Welcome = lazy(() => import('../features/auth/WelcomePage'));
const Profile = lazy(() => import('../features/profile/ProfilePage'));
const SellEntry = lazy(() => import('../features/seller-onboarding/SellEntry'));
const Wizard = lazy(() => import('../features/seller-onboarding/WizardPage'));
const SellerDashboard = lazy(() => import('../features/seller-dashboard/SellerDashboardPage'));
const InterestedBuyers = lazy(() => import('../features/seller-dashboard/InterestedBuyersPage'));
const Preferences = lazy(() => import('../features/buyer-preferences/PreferencesPage'));
const Discover = lazy(() => import('../features/swipe/DiscoverPage'));
const MatchCelebration = lazy(() => import('../features/matches/MatchCelebrationPage'));
const MatchesList = lazy(() => import('../features/matches/MatchesPage'));
const MatchDetail = lazy(() => import('../features/matches/MatchDetailPage'));
const Checkout = lazy(() => import('../features/payment/CheckoutPage'));
const Admin = lazy(() => import('../features/admin/AdminPage'));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      retry: (count, err) => !(err instanceof ApiError && err.status < 500) && count < 2,
    },
  },
});

export function App() {
  const { i18n } = useTranslation();

  useEffect(() => {
    void refreshSession();
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Suspense fallback={<FullScreenLoader />}>
          <Routes>
            <Route element={<PublicOnly />}>
              <Route path="/" element={<Landing />} />
              <Route path="/login" element={<Login />} />
            </Route>

            <Route element={<RequireAuth />}>
              <Route path="/welcome" element={<Welcome />} />

              <Route element={<RequireRole roles={['seller']} />}>
                <Route path="/sell/new" element={<Wizard />} />
                <Route path="/sell/:id/edit" element={<Wizard />} />
              </Route>
              <Route element={<RequireRole roles={['buyer']} />}>
                <Route path="/match/:id" element={<MatchCelebration />} />
                <Route path="/pay/:paymentId" element={<Checkout />} />
              </Route>

              <Route element={<AppShell />}>
                <Route element={<RequireRole roles={['seller', 'buyer', 'admin']} />}>
                  <Route path="/profile" element={<Profile />} />
                </Route>
                <Route element={<RequireRole roles={['seller']} />}>
                  <Route path="/sell" element={<SellEntry />} />
                  <Route path="/seller" element={<SellerDashboard />} />
                  <Route path="/seller/:id/interested" element={<InterestedBuyers />} />
                </Route>
                <Route element={<RequireRole roles={['buyer']} />}>
                  <Route path="/preferences" element={<Preferences />} />
                  <Route path="/discover" element={<Discover />} />
                  <Route path="/matches" element={<MatchesList />} />
                  <Route path="/matches/:id" element={<MatchDetail />} />
                </Route>
                <Route element={<RequireRole roles={['admin']} />}>
                  <Route path="/admin/*" element={<Admin />} />
                </Route>
              </Route>
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
      <Toaster
        position="top-center"
        dir={i18n.dir()}
        toastOptions={{ className: 'font-sans rounded-2xl', style: { borderRadius: 18 } }}
        richColors
      />
    </QueryClientProvider>
  );
}
