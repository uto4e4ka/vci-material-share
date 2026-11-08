import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { menuRoleFromAuth } from '../config/nav';
import { MapContainer, TileLayer, Marker, AttributionControl, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { MOCK_SITES, type Site } from '../data/mockSites';
import { Button, Icon } from '../components/home/ui';

type Filter = 'all' | 'active' | 'inactive';

function plural(n: number, one: string, few: string, many: string) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);

const PIN_SVG =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>';

// Метка площадки: подпись с названием, неактивная — серая с пунктиром
const siteIcon = (site: Site, selected: boolean) =>
  L.divIcon({
    className: 'site-pin-wrap',
    html: `<div class="site-pin ${site.active ? '' : 'site-pin--inactive'} ${
      selected ? 'site-pin--selected' : ''
    }">${PIN_SVG}${escapeHtml(site.name)}</div>`,
  });

const FitSites: React.FC<{ sites: Site[] }> = ({ sites }) => {
  const map = useMap();
  useEffect(() => {
    if (sites.length === 0) return;
    const bounds = L.latLngBounds(sites.map((site) => [site.lat, site.lng]));
    map.fitBounds(bounds, { padding: [80, 80], maxZoom: 14 });
  }, [sites, map]);
  return null;
};

const PanToSite: React.FC<{ site: Site | null }> = ({ site }) => {
  const map = useMap();
  useEffect(() => {
    if (site) map.panTo([site.lat, site.lng], { duration: 0.6 });
  }, [site, map]);
  return null;
};

const StatusPill: React.FC<{ active: boolean }> = ({ active }) =>
  active ? (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-green-50 px-2.5 py-1 text-xs font-semibold text-green-600 whitespace-nowrap">
      <span className="w-1.5 h-1.5 rounded-full bg-green-600" />
      Активна
    </span>
  ) : (
    <span className="inline-flex items-center rounded-full bg-gray-100 px-2.5 py-1 text-xs font-semibold text-gray-500 whitespace-nowrap">
      Неактивна
    </span>
  );

const SiteRow: React.FC<{
  site: Site;
  selected: boolean;
  menuOpen: boolean;
  onSelect: () => void;
  onToggleMenu: () => void;
  onOpen: () => void;
}> = ({ site, selected, menuOpen, onSelect, onToggleMenu, onOpen }) => (
  <li className="relative">
    <div
      role="button"
      tabIndex={0}
      onClick={onSelect}
      onDoubleClick={onOpen}
      onKeyDown={(event) => {
        if (event.key === 'Enter') onOpen();
        if (event.key === ' ') {
          event.preventDefault();
          onSelect();
        }
      }}
      aria-pressed={selected}
      className={`flex items-center gap-3 rounded-[14px] border p-3.5 cursor-pointer outline-none transition-colors focus-visible:ring-2 focus-visible:ring-green-500 ${
        selected ? 'border-green-400 bg-green-50' : 'border-transparent bg-gray-50 hover:bg-gray-100'
      }`}
    >
      <div
        className={`w-11 h-11 shrink-0 rounded-xl flex items-center justify-center ${
          site.active ? 'bg-green-100 text-green-600' : 'bg-gray-100 text-gray-400'
        }`}
      >
        <Icon name="pin" className="w-5 h-5" />
      </div>
      <div className="flex-1 min-w-0">
        <p className={`text-[15px] font-semibold truncate ${site.active ? 'text-gray-900' : 'text-gray-400'}`}>
          {site.name}
        </p>
        <p className={`mt-0.5 flex items-center gap-1.5 text-[13px] ${site.active ? 'text-gray-500' : 'text-gray-400'}`}>
          <span className="truncate">{site.address}</span>
          <span aria-hidden="true">·</span>
          <Icon name="box" className="w-3.5 h-3.5 shrink-0" />
          <span className="whitespace-nowrap">
            {site.positionsCount} {plural(site.positionsCount, 'позиция', 'позиции', 'позиций')}
          </span>
        </p>
      </div>
      <StatusPill active={site.active} />
      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          onToggleMenu();
        }}
        aria-label={`Действия: ${site.name}`}
        aria-expanded={menuOpen}
        className={`w-8 h-8 shrink-0 rounded-lg flex items-center justify-center text-gray-500 hover:bg-white ${
          menuOpen ? 'bg-white border border-gray-200' : ''
        }`}
      >
        <Icon name="more" className="w-4 h-4" />
      </button>
    </div>

    {menuOpen && (
      <div
        className="absolute right-3 top-full z-30 -mt-2 w-60 rounded-xl border border-gray-200 bg-white p-1.5 shadow-lg"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          onClick={onOpen}
          className="w-full rounded-lg px-3 py-2 text-left text-sm text-gray-900 hover:bg-gray-50"
        >
          Открыть
        </button>
      </div>
    )}
  </li>
);

export const SitesPage: React.FC = () => {
  const navigate = useNavigate();
  const { me } = useAuth();
  const canCreate = menuRoleFromAuth(me?.user?.role) === 'user';
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(MOCK_SITES[0]?.id ?? null);
  const [menuId, setMenuId] = useState<string | null>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const sites = MOCK_SITES;
  const activeCount = sites.filter((site) => site.active).length;
  const inactiveCount = sites.length - activeCount;

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sites
      .filter((site) => filter === 'all' || site.active === (filter === 'active'))
      .filter((site) => !q || `${site.name} ${site.address}`.toLowerCase().includes(q))
      .sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name, 'ru'));
  }, [sites, filter, query]);

  const selected = visible.find((site) => site.id === selectedId) ?? null;

  useEffect(() => {
    if (!menuId) return;
    const onDocClick = (event: MouseEvent) => {
      if (!listRef.current?.contains(event.target as Node)) setMenuId(null);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuId(null);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuId]);

  const tabs: { value: Filter; label: string; count: number }[] = [
    { value: 'all', label: 'Все', count: sites.length },
    { value: 'active', label: 'Активные', count: activeCount },
    { value: 'inactive', label: 'Неактивные', count: inactiveCount },
  ];

  const openSite = (id: string) => navigate(`/sites/${id}`);

  return (
    <div className="min-h-full lg:h-full flex flex-col gap-5 bg-[#F2F2F7] px-4 py-4 md:px-6 md:py-5">
      <div className="flex flex-wrap items-center gap-3">
        <div className="inline-flex gap-1 rounded-xl bg-gray-200/70 p-1" role="tablist">
          {tabs.map((tab) => {
            const active = tab.value === filter;
            return (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(tab.value)}
                className={`rounded-lg px-3.5 py-1.5 text-sm font-semibold transition-colors ${
                  active ? 'bg-white text-green-600 shadow-sm' : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                {tab.label}
                <span className={`ml-1.5 text-xs font-medium ${active ? 'text-green-600' : 'text-gray-400'}`}>
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <label className="flex-1 min-w-[220px] max-w-[340px] flex items-center gap-2 h-10 px-3 rounded-xl border border-gray-200 bg-white text-sm text-gray-500 focus-within:border-green-500">
          <Icon name="search" className="w-4 h-4 shrink-0" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Поиск по названию или адресу"
            className="w-full bg-transparent outline-none text-gray-900 placeholder:text-gray-500"
          />
        </label>

        {canCreate && (
          <Button icon="plus" className="ml-auto" onClick={() => navigate('/sites/new')}>
            Создать площадку
          </Button>
        )}
      </div>

      <div className="flex-1 min-h-0 flex flex-col lg:flex-row gap-5">
        <section className="lg:w-[640px] shrink-0 min-h-0 flex flex-col rounded-[20px] border border-gray-200 bg-white p-4">
          <div className="flex items-center justify-between px-1 pb-3">
            <p className="text-sm font-semibold text-gray-900">
              {visible.length} {plural(visible.length, 'площадка', 'площадки', 'площадок')}
            </p>
            <p className="text-[13px] text-gray-500">Сначала активные</p>
          </div>

          <div className="lg:flex-1 lg:min-h-0 lg:overflow-y-auto">
            {sites.length === 0 ? (
              <div className="rounded-[14px] bg-gray-50 p-8 text-center">
                <p className="text-[15px] font-semibold text-gray-900">У вас пока нет площадок</p>
                <p className="mt-1 text-sm text-gray-500">
                  Создайте площадку, чтобы добавлять на неё позиции склада.
                </p>
              </div>
            ) : visible.length === 0 ? (
              <div className="rounded-[14px] bg-gray-50 p-6 text-center text-sm text-gray-500">
                Ничего не найдено
              </div>
            ) : (
              <ul ref={listRef} className="flex flex-col gap-2.5">
                {visible.map((site) => (
                  <SiteRow
                    key={site.id}
                    site={site}
                    selected={site.id === selectedId}
                    menuOpen={site.id === menuId}
                    onSelect={() => setSelectedId(site.id)}
                    onToggleMenu={() => setMenuId((id) => (id === site.id ? null : site.id))}
                    onOpen={() => openSite(site.id)}
                  />
                ))}
              </ul>
            )}

            <p className="mt-2.5 rounded-xl bg-gray-50 px-3.5 py-3 text-[13px] text-gray-500">
              Площадка → Склад → Продажа. Позиции склада берут точку на карте из своей площадки.
            </p>
          </div>
        </section>

        <section className="relative flex-1 min-h-[360px] rounded-[20px] overflow-hidden border border-gray-200">
          <MapContainer
            center={[55.751244, 37.618423]}
            zoom={12}
            scrollWheelZoom={true}
            attributionControl={false}
            className="absolute inset-0 h-full w-full z-0"
          >
            <AttributionControl prefix={false} />
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <FitSites sites={visible} />
            <PanToSite site={selected} />

            {visible.map((site) => (
              <Marker
                key={site.id}
                position={[site.lat, site.lng]}
                icon={siteIcon(site, site.id === selectedId)}
                zIndexOffset={site.id === selectedId ? 1000 : 0}
                eventHandlers={{ click: () => setSelectedId(site.id) }}
              />
            ))}
          </MapContainer>

          <div className="absolute left-4 bottom-4 right-4 sm:right-auto z-[500] rounded-xl bg-white px-3.5 py-2.5 shadow-lg text-xs text-gray-700 flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-green-600" />
                Активная площадка
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full border border-dashed border-gray-400" />
                Неактивная — её позиции не видны покупателям и не попадают в подбор
              </span>
            </div>
            <span className="inline-flex items-center gap-1.5 text-gray-500">
              <Icon name="info" className="w-3.5 h-3.5 shrink-0" />
              Карта видна только вам. Покупатели видят не площадки, а позиции с активной продажей
            </span>
          </div>
        </section>
      </div>
    </div>
  );
};
