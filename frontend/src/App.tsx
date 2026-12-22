import { useState, useEffect } from 'react';
import {
  createBrowserRouter,
  createRoutesFromElements,
  RouterProvider,
  Route,
  Navigate,
  Outlet,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import { NavigationMenu } from './components/NavigationMenu';
import { NewYearDecor } from './components/NewYearDecor';
import { TopBar } from './components/home/TopBar';
import { ProfilePage } from './pages/ProfilePage';
import { PurchasesPage } from './pages/PurchasesPage';
import { DealDetailPage } from './pages/DealDetailPage';
import { OrganizationsPage } from './pages/OrganizationsPage';
import { HomePage } from './pages/HomePage';
import { WarehousePage } from './pages/WarehousePage';
import { WarehouseFormPage } from './pages/WarehouseFormPage';
import { SitesPage } from './pages/SitesPage';
import { SalesPage } from './pages/SalesPage';
import { SaleEditPage } from './pages/SaleEditPage';
import { WelcomePage } from './pages/WelcomePage';
import { CallbackPage } from './pages/CallbackPage';
import { OnboardingPage } from './pages/OnboardingPage';
import { AuthProvider } from './auth/AuthProvider';
import { SitesContextProvider } from './context/SitesContextProvider';
import { RequireAuth, FullScreenSpinner } from './auth/RequireAuth';
import { useAuth } from './auth/AuthContext';
import { getPageTitle } from './config/nav';
import { useMediaQuery } from './hooks/useMediaQuery';
import { REMOVAL_PUBLISHED } from './sales/lotDraft';

const NotFoundPage = () => (
  <div className="p-8">
    <h1 className="text-2xl font-bold text-red-600">404 — Страница не найдена</h1>
    <p className="text-gray-600 mt-2">К сожалению, запрашиваемый раздел не существует.</p>
  </div>
);

// Оболочка приложения: боковое меню + страница
const AppLayout = () => {
  const { status, me } = useAuth();
  const isDesktop = useMediaQuery('(min-width: 768px)');
  const location = useLocation();
  const [menuPath, setMenuPath] = useState<string | null>(null);
  const [newYearEnabled, setNewYearEnabled] = useState(true);
  const toggleNewYear = () => setNewYearEnabled((enabled) => !enabled);
  const mobileOpen = !isDesktop && menuPath === location.pathname;

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileOpen]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuPath(null);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [mobileOpen]);

  const layout = (
    <div className="h-dvh min-h-0 flex flex-col">
      {newYearEnabled && <NewYearDecor />}
      <NavigationMenu newYearEnabled={newYearEnabled} mobileOpen={mobileOpen} onMobileClose={() => setMenuPath(null)} />
      {!isDesktop && (
        <header className="shrink-0 z-[60] h-14 bg-white border-b border-gray-200 px-2 flex items-center gap-1">
          <button
            type="button"
            className="w-11 h-11 flex items-center justify-center rounded-lg hover:bg-gray-50"
            aria-label={mobileOpen ? 'Закрыть меню' : 'Открыть меню'}
            onClick={() =>
              setMenuPath((path) => (path === location.pathname ? null : location.pathname))
            }
          >
            {mobileOpen ? (
              <span className="text-2xl leading-none text-gray-800">×</span>
            ) : (
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                className="w-6 h-6 text-gray-800"
                aria-hidden
              >
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            )}
          </button>
          <h1 className="flex-1 text-center font-medium text-gray-900 truncate">
            {getPageTitle(location.pathname)}
          </h1>
          <TopBar mode="mobile" newYearEnabled={newYearEnabled} onToggleNewYear={toggleNewYear} />
        </header>
      )}
      <main className={`flex-1 min-h-0 flex flex-col ${isDesktop ? 'pl-[88px]' : ''}`}>
        {isDesktop && (
          <div className="shrink-0 z-20">
            <TopBar newYearEnabled={newYearEnabled} onToggleNewYear={toggleNewYear} />
          </div>
        )}
        <div className="flex-1 min-h-0 overflow-auto">
          <Outlet context={newYearEnabled} />
        </div>
      </main>
    </div>
  );
  if (status === 'loading') return <FullScreenSpinner />;
  if (status === 'onboarding') return <Navigate to="/onboarding" replace />;
  if (me?.user?.blocked_at && location.pathname !== '/profile' && !location.pathname.startsWith('/warehouse')) {
    return <Navigate to="/profile" replace />;
  }
  if (location.pathname.startsWith('/warehouse') && me?.user?.blocked_at) {
    return <SitesContextProvider><Outlet /></SitesContextProvider>;
  }
  return <SitesContextProvider>{layout}</SitesContextProvider>;
};

function SalesRoute() {
  const { state } = useLocation();
  const navigate = useNavigate();
  const published = state?.message === REMOVAL_PUBLISHED;

  useEffect(() => {
    if (!published) return;
    const timer = window.setTimeout(() => navigate('/sales', { replace: true, state: null }), 4000);
    return () => window.clearTimeout(timer);
  }, [navigate, published]);

  return (
    <>
      {published && <p role="status" className="bg-green-50 px-6 py-3 text-sm text-green-800">{REMOVAL_PUBLISHED}</p>}
      <SalesPage />
    </>
  );
}

const router = createBrowserRouter(
  createRoutesFromElements(
    <>
          {/* Публичные страницы: вход через Keycloak и завершение регистрации */}
          <Route path="/welcome" element={<WelcomePage />} />
          <Route path="/callback" element={<CallbackPage />} />
          <Route path="/onboarding" element={<OnboardingPage />} />

          <Route element={<AppLayout />} hydrateFallbackElement={<FullScreenSpinner />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/map" lazy={async () => ({ Component: (await import('./pages/MapPage')).MapPage })} />
            <Route path="/404" element={<NotFoundPage />} />
            <Route path="/sites" element={<SitesPage />} />
            <Route path="/warehouse" element={<WarehousePage />} />
            <Route path="/warehouse/new" element={<WarehouseFormPage />} />
            <Route path="/warehouse/:id" lazy={async () => ({ Component: (await import('./pages/WarehouseItemPage')).WarehouseItemPage })} />
            <Route path="/sales" element={<SalesRoute />} />
            <Route path="/sales/:id" element={<SaleEditPage />} />
            <Route element={<RequireAuth><Outlet /></RequireAuth>}>
              <Route path="/profile" element={<ProfilePage />} />

              <Route path="/sites/new" lazy={async () => ({ Component: (await import('./pages/SiteFormPage')).SiteFormPage })} />
              <Route path="/sites/:id" lazy={async () => ({ Component: (await import('./pages/SiteEditPage')).SiteEditPage })} />
              <Route path="/sales/new" lazy={async () => ({ Component: (await import('./pages/SalesNewPage')).SalesNewPage })} />
              <Route path="/purchases" element={<PurchasesPage />} />
              <Route path="/purchases/new" lazy={async () => ({ Component: (await import('./pages/PurchaseNewPage')).PurchaseNewPage })} />
              <Route path="/deals/:id" element={<DealDetailPage />} />
              <Route path="/admin/*" lazy={async () => ({ Component: (await import('./pages/AdminPage')).AdminPage })} />
              <Route path="/planning" element={<Navigate to="/purchases" replace />} />
              <Route path="/directory" element={<Navigate to="/map" replace />} />
              <Route path="/organizations" element={<OrganizationsPage />} />
              <Route path="/my-lots" element={<Navigate to="/sales" replace />} />
              <Route path="/bookings" element={<Navigate to="/purchases" replace />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/404" replace />} />
    </>
  ),
);

// Главный компонент приложения
export default function App() {
  return (
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>
  );
}
