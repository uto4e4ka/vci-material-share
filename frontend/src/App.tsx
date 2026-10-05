import { useState, useEffect } from 'react';
import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { Map } from './components/Map';
import { MOCK_MATERIALS, type Material } from './data/mockMaterials';

const DEFAULT_CENTER = { lat: 55.751244, lng: 37.618423 };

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

function App() {
  const [userCenter, setUserCenter] = useState(DEFAULT_CENTER);
  const [locationName, setLocationName] = useState('Москва');
  const [isLocating, setIsLocating] = useState(false);

  const [selectedMaterial, setSelectedMaterial] = useState<Material | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [dealTypes, setDealTypes] = useState({ free: true, sale: true });
  const [radius, setRadius] = useState<number>(0);

  useEffect(() => {
    handleUseMyLocation();
  }, []);

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      alert('Ваш браузер не поддерживает геолокацию.');
      return;
    }

    setIsLocating(true);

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

        switch (error.code) {
          case error.PERMISSION_DENIED:
            alert('Браузер блокирует доступ к геолокации. На локальных IP (192.168.x.x) геолокация запрещена политикой безопасности браузеров. Откройте через http://localhost:5173');
            break;
          case error.POSITION_UNAVAILABLE:
            alert('Информация о местоположении недоступна.');
            break;
          case error.TIMEOUT:
            alert('Превышено время ожидания ответа геолокации.');
            break;
          default:
            alert('Не удалось определить местоположение.');
            break;
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      }
    );
  };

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
    <div className="flex flex-col h-screen w-screen overflow-hidden">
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
}

export default App;