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
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/home/TopBar';
import { Map } from './components/Map';
import { PagePlaceholder } from './components/PagePlaceholder';
import { MOCK_MATERIALS, type Material } from './data/mockMaterials';
import { HomePage } from './pages/HomePage';
import { WarehousePage } from './pages/WarehousePage';
import { WarehouseFormPage } from './pages/WarehouseFormPage';
import { WarehouseItemPage } from './pages/WarehouseItemPage';
import { SitesPage } from './pages/SitesPage';
import { SiteFormPage } from './pages/SiteFormPage';
import { SiteEditPage } from './pages/SiteEditPage';
import { SalesPage } from './pages/SalesPage';
import { SalesNewPage } from './pages/SalesNewPage';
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

// Вспомогательная функция расчета расстояния
function getDistanceFromLatLonInKm(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

const DEFAULT_CENTER = { lat: 55.751244, lng: 37.618423 };

// Страница с Картой и Фильтрами
const MapPage = () => {
  const [userCenter, setUserCenter] = useState(DEFAULT_CENTER);
  const [locationName, setLocationName] = useState('Москва');
  const [isLocating, setIsLocating] = useState(() => 'geolocation' in navigator);

  const [selectedMaterial, setSelectedMaterial] = useState<Material | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [dealTypes, setDealTypes] = useState({ free: true, sale: true });
  const [radius, setRadius] = useState<number>(0);

  const requestGeolocation = () => {
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const newCoords = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        };
        setUserCenter(newCoords);
        setLocationName('Моё местоположение');
        setIsLocating(false);
      },
      (error) => {
        setIsLocating(false);
        console.warn('Ошибка геолокации:', error);
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      }
    );
  };

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      alert('Ваш браузер не поддерживает геолокацию.');
      return;
    }
    setIsLocating(true);
    requestGeolocation();
  };

  useEffect(() => {
    if ('geolocation' in navigator) requestGeolocation();
  }, []);

  const handleSearchLocation = async (query: string) => {
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}`
      );
      const data = await response.json();

      if (data && data.length > 0) {
        const { lat, lon } = data[0];
        setUserCenter({ lat: parseFloat(lat), lng: parseFloat(lon) });
        setLocationName(query);
      } else {
        alert('Город или адрес не найден');
      }
    } catch (error) {
      console.error('Ошибка геокодинга:', error);
    }
  };

  const handleDealTypeChange = (type: 'free' | 'sale') => {
    setDealTypes((prev) => ({ ...prev, [type]: !prev[type] }));
  };

  const filteredMaterials = MOCK_MATERIALS.filter((item) => {
    if (selectedCategory && item.category !== selectedCategory) return false;
    if (!dealTypes[item.dealType]) return false;

    if (radius > 0) {
      const distance = getDistanceFromLatLonInKm(
        userCenter.lat,
        userCenter.lng,
        item.lat,
        item.lng
      );
      if (distance > radius) return false;
    }

    return true;
  });

  return (
    <div className="flex flex-col h-full min-h-0 w-full overflow-hidden">
      <div className="flex flex-1 min-h-0 overflow-hidden">
        <Sidebar
          materials={filteredMaterials}
          selectedMaterial={selectedMaterial}
          onSelectMaterial={setSelectedMaterial}
          selectedCategory={selectedCategory}
          onCategoryChange={setSelectedCategory}
          dealTypes={dealTypes}
          onDealTypeChange={handleDealTypeChange}
          radius={radius}
          onRadiusChange={setRadius}
          locationName={locationName}
          onSearchLocation={handleSearchLocation}
          onUseMyLocation={handleUseMyLocation}
          isLocating={isLocating}
        />
        <Map
          materials={filteredMaterials}
          selectedMaterial={selectedMaterial}
          onSelectMaterial={setSelectedMaterial}
          userCenter={userCenter}
          radius={radius}
        />
      </div>
    </div>
  );
};

// Заглушки для функционала
const PlanningPage = () => <div className="p-8"><h1 className="text-2xl font-bold">Планирование</h1></div>;
const DirectoryPage = () => <div className="p-8"><h1 className="text-2xl font-bold">Справочник</h1></div>;
const OrganizationsPage = () => <div className="p-8"><h1 className="text-2xl font-bold">Организации</h1></div>;
const MyLotsPage = () => <div className="p-8"><h1 className="text-2xl font-bold">Мои лоты</h1></div>;
const BookingsPage = () => <div className="p-8"><h1 className="text-2xl font-bold">Бронирования</h1></div>;
const NotFoundPage = () => (
  <div className="p-8">
    <h1 className="text-2xl font-bold text-red-600">404 — Страница не найдена</h1>
    <p className="text-gray-600 mt-2">К сожалению, запрашиваемый раздел не существует.</p>
  </div>
);

const StubPage = ({ title }: { title: string }) => <PagePlaceholder title={title} />;


// Оболочка закрытой части приложения: боковое меню + страница
const AppLayout = () => {
  const { status, me } = useAuth();
  const isDesktop = useMediaQuery('(min-width: 768px)');
  const location = useLocation();
  const [menuPath, setMenuPath] = useState<string | null>(null);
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
      <NavigationMenu mobileOpen={mobileOpen} onMobileClose={() => setMenuPath(null)} />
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
          <TopBar mode="mobile" />
        </header>
      )}
      <main className={`flex-1 min-h-0 flex flex-col ${isDesktop ? 'pl-[88px]' : ''}`}>
        {isDesktop && (
          <div className="shrink-0 z-20">
            <TopBar />
          </div>
        )}
        <div className="flex-1 min-h-0 overflow-auto">
          <Outlet />
        </div>
      </main>
    </div>
  );
  if (status === 'loading') return <FullScreenSpinner />;
  if (status === 'onboarding') return <Navigate to="/onboarding" replace />;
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

          <Route element={<AppLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/map" element={<MapPage />} />
            <Route path="/404" element={<NotFoundPage />} />
            <Route path="/sites" element={<SitesPage />} />
            <Route path="/warehouse" element={<WarehousePage />} />
            <Route path="/warehouse/new" element={<WarehouseFormPage />} />
            <Route path="/warehouse/:id" element={<WarehouseItemPage />} />
            <Route path="/sales" element={<SalesRoute />} />
            <Route path="/sales/:id" element={<SaleEditPage />} />
            <Route element={<RequireAuth><Outlet /></RequireAuth>}>
              <Route path="/profile" element={<StubPage title="Профиль" />} />

              <Route path="/sites/new" element={<SiteFormPage />} />
              <Route path="/sites/:id" element={<SiteEditPage />} />
              <Route path="/sales/new" element={<SalesNewPage />} />
              <Route path="/purchases" element={<StubPage title="Покупки" />} />
              <Route path="/purchases/new" element={<StubPage title="Создание покупки" />} />
              <Route path="/deals/:id" element={<StubPage title="Сделка" />} />
              <Route path="/admin/*" element={<StubPage title="Администрирование" />} />
              <Route path="/planning" element={<PlanningPage />} />
              <Route path="/directory" element={<DirectoryPage />} />
              <Route path="/organizations" element={<OrganizationsPage />} />
              <Route path="/my-lots" element={<MyLotsPage />} />
              <Route path="/bookings" element={<BookingsPage />} />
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
