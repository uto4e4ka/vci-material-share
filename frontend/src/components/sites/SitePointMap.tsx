import { useEffect, useMemo } from 'react';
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
  readOnly?: boolean;
  label?: string;
  active?: boolean;
  zoom?: number;
  hint?: string;
  hintTone?: 'default' | 'warning';
}

const PIN_SVG =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>';

const pointIcon = L.divIcon({
  className: 'site-pin-wrap',
  html: `<div class="site-pin site-pin--selected" style="padding:8px;border-radius:999px">${PIN_SVG}</div>`,
  iconSize: [32, 32],
  iconAnchor: [16, 16],
});

const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);

const namedIcon = (label: string, active: boolean) =>
  L.divIcon({
    className: 'site-pin-wrap',
    html: `<div class="site-pin ${active ? 'site-pin--selected' : 'site-pin--inactive'}">${PIN_SVG}${escapeHtml(label)}</div>`,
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

export const SitePointMap = ({
  center,
  focusToken,
  point,
  onPointChange,
  readOnly = false,
  label,
  active = true,
  zoom = 12,
  hint,
  hintTone = 'default',
}: SitePointMapProps) => {
  const icon = useMemo(() => (label ? namedIcon(label, active) : pointIcon), [label, active]);
  const overlay =
    hint ??
    (point
      ? 'Перетащите метку, чтобы уточнить адрес'
      : 'Нажмите на карту или выберите адрес, чтобы указать точку');

  return (
    <div className="absolute inset-0 bg-gray-100">
      <MapContainer
        center={[center.lat, center.lng]}
        zoom={zoom}
        scrollWheelZoom
        attributionControl={false}
        className="absolute inset-0 h-full w-full z-0"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <FlyToCenter center={center} focusToken={focusToken} />
        {!readOnly && <MapClick onPointChange={onPointChange} />}
        {point && (
          <Marker
            position={[point.lat, point.lng]}
            icon={icon}
            draggable={!readOnly}
            eventHandlers={
              readOnly
                ? undefined
                : {
                    dragend: (event) => {
                      const next = event.target.getLatLng();
                      onPointChange({ lat: next.lat, lng: next.lng });
                    },
                  }
            }
          />
        )}
      </MapContainer>
      {overlay && (
        <p
          className={`pointer-events-none absolute left-4 top-4 z-[500] max-w-xs rounded-xl px-3 py-2 text-xs leading-snug shadow-lg ${
            hintTone === 'warning' ? 'bg-amber-50 text-amber-900' : 'bg-white text-gray-700'
          }`}
        >
          {overlay}
        </p>
      )}
    </div>
  );
};
