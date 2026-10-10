import React, { useEffect, useMemo, useState } from 'react';
import { MapContainer, TileLayer, Marker, Circle, CircleMarker, AttributionControl, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { OFFERS, OFFER_CATEGORIES, USER_CENTER, type Offer } from '../../data/mockDashboard';
import { Avatar, Button, Card, LinkArrow, Pill, Segmented, SectionTitle } from './ui';

function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

const formatKm = (km: number) => `${km.toFixed(1).replace('.', ',')} км`;

// Маркер-цена вместо стандартной булавки
const priceIcon = (price: string, active: boolean) =>
  L.divIcon({
    className: 'price-pin-wrap',
    html: `<div class="price-pin ${active ? 'price-pin--active' : ''}">${price}</div>`,
  });

const FitRadius: React.FC<{ radius: number }> = ({ radius }) => {
  const map = useMap();
  useEffect(() => {
    const bounds = L.latLng(USER_CENTER.lat, USER_CENTER.lng).toBounds(radius * 2000);
    map.fitBounds(bounds, { padding: [10, 10] });
  }, [radius, map]);
  return null;
};

const FlyToOffer: React.FC<{ offer: Offer | null }> = ({ offer }) => {
  const map = useMap();
  useEffect(() => {
    if (offer) map.panTo([offer.lat, offer.lng], { duration: 0.6 });
  }, [offer, map]);
  return null;
};

export const NearbyOffers: React.FC = () => {
  const [radius, setRadius] = useState<1 | 5 | 10>(5);
  const [category, setCategory] = useState<string>('');
  const [selectedId, setSelectedId] = useState<string>(OFFERS[0].id);

  const offers = useMemo(
    () =>
      OFFERS.map((offer) => ({ ...offer, distance: distanceKm(USER_CENTER, offer) }))
        .filter((offer) => offer.distance <= radius)
        .filter((offer) => !category || offer.category === category)
        .sort((a, b) => a.distance - b.distance),
    [radius, category],
  );

  const selected = offers.find((offer) => offer.id === selectedId) ?? null;

  return (
    <Card className="flex flex-col gap-4">
      <SectionTitle
        title="Предложения рядом"
        subtitle={`Подобрано под ваши закупки · ${offers.length} лотов в радиусе ${radius} км`}
        right={
          <div className="flex items-center gap-4">
            <Segmented
              options={[
                { value: 1 as const, label: '1 км' },
                { value: 5 as const, label: '5 км' },
                { value: 10 as const, label: '10 км' },
              ]}
              value={radius}
              onChange={setRadius}
            />
            <LinkArrow>Открыть карту</LinkArrow>
          </div>
        }
      />

      <div className="flex flex-wrap gap-2">
        {['', ...OFFER_CATEGORIES].map((name) => {
          const active = name === category;
          return (
            <button
              key={name || 'all'}
              type="button"
              onClick={() => setCategory(name)}
              className={`rounded-full px-3.5 py-1.5 text-[13px] font-semibold transition-colors ${
                active ? 'bg-green-600 text-white' : 'bg-white text-gray-700 border border-gray-200 hover:bg-gray-50'
              }`}
            >
              {name || 'Все'}
            </button>
          );
        })}
      </div>

      <div className="flex flex-col xl:flex-row gap-5">
        <ul className="xl:w-[620px] shrink-0 flex flex-col gap-2.5">
          {offers.length === 0 && (
            <li className="rounded-[14px] bg-gray-50 p-6 text-center text-sm text-gray-500">
              В этом радиусе пока ничего нет. Попробуйте увеличить радиус.
            </li>
          )}
          {offers.map((offer) => {
            const active = offer.id === selectedId;
            return (
              <li key={offer.id}>
                <button
                  type="button"
                  onClick={() => setSelectedId(offer.id)}
                  className={`w-full flex items-center gap-3 rounded-[14px] p-3 text-left transition-colors ${
                    active ? 'bg-green-50 ring-[1.5px] ring-green-300' : 'bg-gray-50 hover:bg-gray-100'
                  }`}
                >
                  <Avatar>{offer.initials}</Avatar>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-gray-900">{offer.title}</p>
                    <p className="text-[13px] text-gray-500">
                      {formatKm(offer.distance)} · {offer.seller}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <span className="text-sm font-semibold text-gray-900 whitespace-nowrap">{offer.price}</span>
                    <Pill tone="green">−{offer.discount}% к рынку</Pill>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>

        <div className="relative flex-1 min-h-[380px] rounded-2xl overflow-hidden border border-gray-100">
          <MapContainer
            center={[USER_CENTER.lat, USER_CENTER.lng]}
            zoom={13}
            scrollWheelZoom={false}
            attributionControl={false}
            className="absolute inset-0 h-full w-full z-0"
          >
            <AttributionControl prefix={false} />
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <FitRadius radius={radius} />
            <FlyToOffer offer={selected} />

            <Circle
              center={[USER_CENTER.lat, USER_CENTER.lng]}
              radius={radius * 1000}
              pathOptions={{ color: '#16A34A', weight: 1.5, dashArray: '6 6', fillColor: '#16A34A', fillOpacity: 0.06 }}
            />
            <CircleMarker
              center={[USER_CENTER.lat, USER_CENTER.lng]}
              radius={7}
              pathOptions={{ color: '#ffffff', weight: 3, fillColor: '#3B82F6', fillOpacity: 1 }}
            />

            {offers.map((offer) => (
              <Marker
                key={offer.id}
                position={[offer.lat, offer.lng]}
                icon={priceIcon(offer.shortPrice, offer.id === selectedId)}
                zIndexOffset={offer.id === selectedId ? 1000 : 0}
                eventHandlers={{ click: () => setSelectedId(offer.id) }}
              />
            ))}
          </MapContainer>

          {selected && (
            <div className="absolute right-4 top-4 z-[500] w-[300px] rounded-xl bg-white p-3.5 shadow-lg">
              <p className="text-[13px] font-semibold text-gray-900">{selected.title}</p>
              <p className="mt-1 text-xs text-gray-500">
                {selected.seller} · {formatKm(selected.distance)}
              </p>
              <div className="mt-3 flex gap-2">
                <Button size="sm">Забронировать</Button>
                <Button size="sm" variant="secondary" icon="pin">
                  Маршрут
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </Card>
  );
};
