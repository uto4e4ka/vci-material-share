import { useEffect } from 'react';
import { AttributionControl, Circle, CircleMarker, MapContainer, Marker, TileLayer, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { money } from '../market/format';
import { validPoint, type Offer, type Point } from '../market/offers';

interface MapProps {
  center: Point;
  radius: number;
  offers: Offer[];
  selected?: Offer;
  onSelect: (id: string) => void;
  onCenter: (center: Point) => void;
}

function View({ center, radius, selected, onCenter }: MapProps) {
  const map = useMapEvents({
    click({ latlng }) {
      const { lat, lng } = latlng.wrap();
      onCenter({ lat, lon: lng });
    },
  });
  useEffect(() => {
    if (selected) map.setView([selected.lat, selected.lon], 15);
    else map.fitBounds(L.latLng(center.lat, center.lon).toBounds(radius * 2000), { padding: [12, 12] });
  }, [map, selected, center, radius]);
  return null;
}

export function Map(props: MapProps) {
  const { center, radius, offers, selected, onSelect } = props;
  const position: L.LatLngTuple = [center.lat, center.lon];
  const groups: Record<string, Offer[]> = {};
  for (const offer of offers.filter(validPoint)) {
    const key = offer.lat + ',' + offer.lon;
    (groups[key] ??= []).push(offer);
  }
  return <MapContainer center={position} zoom={11} attributionControl={false} className="isolate z-0 h-full w-full">
    <AttributionControl prefix={false} />
    <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
      url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
    <View {...props} />
    <Circle center={position} radius={radius * 1000} interactive={false}
      pathOptions={{ color: '#16A34A', weight: 2, fillOpacity: 0.06 }} />
    <CircleMarker center={position} radius={7} interactive={false}
      pathOptions={{ color: '#fff', fillColor: '#2563eb', fillOpacity: 1 }} />
    {Object.entries(groups).map(([key, group]) => {
      if (!group?.length) return null;
      const index = group.findIndex(o => o.request_item_id === selected?.request_item_id);
      const offer = group[Math.max(index, 0)];
      const label = money(offer.price_per_unit) + (group.length > 1 ? ' · ' + group.length + ' поз.' : '');
      const icon = L.divIcon({
        className: 'price-pin-wrap',
        html: '<div class="price-pin ' + (index >= 0 ? 'price-pin--active' : '') + '">' + label + '</div>',
      });
      return <Marker key={key} position={[offer.lat, offer.lon]} icon={icon} title={offer.title}
        alt={offer.title} zIndexOffset={index >= 0 ? 1000 : 0}
        eventHandlers={{ click: () => onSelect(group[(index + 1) % group.length].request_item_id) }} />;
    })}
  </MapContainer>;
}
