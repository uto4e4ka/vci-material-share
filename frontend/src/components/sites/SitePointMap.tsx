import { useEffect } from 'react';
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';

export interface MapPoint {
  lat: number;
  lng: number;
}

interface SitePointMapProps {
  center: MapPoint;
  focusToken: number;
  point: MapPoint | null;
  onPointChange: (point: MapPoint) => void;
}

const pointIcon = L.divIcon({
  className: 'site-pin-wrap',
  html: '<div class="site-pin site-pin--selected" style="padding:8px;border-radius:999px"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg></div>',
  iconSize: [32, 32],
  iconAnchor: [16, 16],
});

const FlyToCenter = ({ center, focusToken }: { center: MapPoint; focusToken: number }) => {
  const map = useMap();

  useEffect(() => {
    if (focusToken === 0) return;
    map.flyTo([center.lat, center.lng], 16, { duration: 0.6 });
  }, [center, focusToken, map]);

  return null;
};

const MapClick = ({ onPointChange }: { onPointChange: (point: MapPoint) => void }) => {
  useMapEvents({
    click(event) {
      onPointChange({ lat: event.latlng.lat, lng: event.latlng.lng });
    },
  });
  return null;
};

export const SitePointMap = ({ center, focusToken, point, onPointChange }: SitePointMapProps) => (
  <div className="absolute inset-0 bg-gray-100">
    <MapContainer
      center={[center.lat, center.lng]}
      zoom={12}
      scrollWheelZoom
      attributionControl={false}
      className="absolute inset-0 h-full w-full z-0"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <FlyToCenter center={center} focusToken={focusToken} />
      <MapClick onPointChange={onPointChange} />
      {point && (
        <Marker
          position={[point.lat, point.lng]}
          icon={pointIcon}
          draggable
          eventHandlers={{
            dragend: (event) => {
              const next = event.target.getLatLng();
              onPointChange({ lat: next.lat, lng: next.lng });
            },
          }}
        />
      )}
    </MapContainer>
    <p className="pointer-events-none absolute left-4 top-4 z-[500] max-w-xs rounded-xl bg-white px-3 py-2 text-xs leading-snug text-gray-700 shadow-lg">
      {point
        ? 'Перетащите метку, чтобы уточнить адрес'
        : 'Нажмите на карту или выберите адрес, чтобы указать точку'}
    </p>
  </div>
);
