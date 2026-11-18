import { useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Circle, AttributionControl, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import type { Material } from '../data/mockMaterials';

import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';

// Leaflet ищет иконки по своему пути; убираем это, чтобы взять импортированные Vite файлы
delete (L.Icon.Default.prototype as unknown as { _getIconUrl?: unknown })._getIconUrl;
L.Icon.Default.mergeOptions({
  iconUrl: markerIcon,
  iconRetinaUrl: markerIcon2x,
  shadowUrl: markerShadow,
});

interface MapProps {
  materials: Material[];
  selectedMaterial: Material | null;
  onSelectMaterial: (material: Material) => void;
  userCenter: { lat: number; lng: number };
  radius: number;
}

const MapFlyTo = ({ target }: { target: { lat: number; lng: number } | null }) => {
  const map = useMap();
  useEffect(() => {
    if (target) {
      map.flyTo([target.lat, target.lng], 12, { duration: 1.2 });
    }
  }, [target, map]);

  return null;
};

export const Map = ({
  materials,
  selectedMaterial,
  onSelectMaterial,
  userCenter,
  radius,
}: MapProps) => {
  const activeFlyTarget = selectedMaterial
    ? { lat: selectedMaterial.lat, lng: selectedMaterial.lng }
    : userCenter;

  return (
    <div className="flex-1 h-full w-full">
      <MapContainer
        center={[userCenter.lat, userCenter.lng]}
        zoom={11}
        scrollWheelZoom={true}
        attributionControl={false}
        className="h-full w-full"
      >
        <AttributionControl prefix={false} />
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <MapFlyTo target={activeFlyTarget} />

        {/* Синий маркер текущей точки отсчета */}
        <Marker position={[userCenter.lat, userCenter.lng]}>
          <Popup>Выбранная точка отсчета</Popup>
        </Marker>

        {/* Отображение радиуса поиска */}
        {radius > 0 && (
          <Circle
            center={[userCenter.lat, userCenter.lng]}
            radius={radius * 1000}
            pathOptions={{ color: '#10b981', fillColor: '#10b981', fillOpacity: 0.15 }}
          />
        )}

        {/* Маркеры стройматериалов */}
        {materials.map((item) => (
          <Marker
            key={item.id}
            position={[item.lat, item.lng]}
            eventHandlers={{
              click: () => onSelectMaterial(item),
            }}
          >
            <Popup>
              <div className="p-1">
                <h3 className="font-bold text-sm">{item.title}</h3>
                <p className="text-xs text-gray-600">{item.quantity}</p>
                <p className="text-xs font-semibold mt-1">
                  {item.dealType === 'free' ? 'Отдам бесплатно' : `${item.price} ₽`}
                </p>
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
};