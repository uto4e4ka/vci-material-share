import { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { NavigationMenu } from './components/NavigationMenu';
import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { Map } from './components/Map';
import { MOCK_MATERIALS, type Material } from './data/mockMaterials';
import { HomePage } from './pages/HomePage';
import { WelcomePage } from './pages/WelcomePage';
import { CallbackPage } from './pages/CallbackPage';
import { OnboardingPage } from './pages/OnboardingPage';
import { AuthProvider } from './auth/AuthProvider';
import { RequireAuth } from './auth/RequireAuth';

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
  // Геолокацию запрашиваем сразу при открытии страницы, поэтому изначально «определяем»
  const [isLocating, setIsLocating] = useState(() => 'geolocation' in navigator);

  const [selectedMaterial, setSelectedMaterial] = useState<Material | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [dealTypes, setDealTypes] = useState({ free: true, sale: true });
  const [radius, setRadius] = useState<number>(0);

  // Состояние меняется только в колбэках геолокации, а не синхронно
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

  // При открытии страницы пробуем определить местоположение пользователя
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
    <div className="flex flex-col h-full w-full overflow-hidden">
      <Header />
      <div className="flex flex-1 overflow-hidden">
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
const CreateLotPage = () => <div className="p-8"><h1 className="text-2xl font-bold">Создание лота</h1></div>;
const OrganizationsPage = () => <div className="p-8"><h1 className="text-2xl font-bold">Организации</h1></div>;
const MyLotsPage = () => <div className="p-8"><h1 className="text-2xl font-bold">Мои лоты</h1></div>;
const BookingsPage = () => <div className="p-8"><h1 className="text-2xl font-bold">Бронирования</h1></div>;
const NotFoundPage = () => (
  <div className="p-8">
    <h1 className="text-2xl font-bold text-red-600">404 — Страница не найдена</h1>
    <p className="text-gray-600 mt-2">К сожалению, запрашиваемый раздел не существует.</p>
  </div>
);

// Оболочка закрытой части приложения: боковое меню + страница
const AppLayout = () => (
  <RequireAuth>
    <div className="flex min-h-screen">
      <NavigationMenu />
      <main className="flex-1 ml-[72px]">
        <Outlet />
      </main>
    </div>
  </RequireAuth>
);

// Главный компонент приложения
export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          {/* Публичные страницы: вход через Keycloak и завершение регистрации */}
          <Route path="/welcome" element={<WelcomePage />} />
          <Route path="/callback" element={<CallbackPage />} />
          <Route path="/onboarding" element={<OnboardingPage />} />

          <Route element={<AppLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/map" element={<MapPage />} />
            <Route path="/planning" element={<PlanningPage />} />
            <Route path="/directory" element={<DirectoryPage />} />
            <Route path="/create-lot" element={<CreateLotPage />} />
            <Route path="/organizations" element={<OrganizationsPage />} />
            <Route path="/my-lots" element={<MyLotsPage />} />
            <Route path="/bookings" element={<BookingsPage />} />
            <Route path="/404" element={<NotFoundPage />} />
          </Route>

          <Route path="*" element={<Navigate to="/404" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
