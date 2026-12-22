import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { loadCategories, loadGuestCategories } from '../api/categories';
import { useAuth } from '../auth/AuthContext';
import { saveReturnPath } from '../auth/returnPath';
import { Map as OfferMap } from '../components/Map';
import { Alert, Empty, Feedback } from '../components/market/Feedback';
import { focusMap } from '../components/market/focusMap';
import { OfferSummary } from '../components/market/OfferSummary';
import { OrderDialog } from '../components/market/OrderDialog';
import { input, link, muted, page, panel, primary, row, secondary, selected } from '../components/market/styles';
import { useSitesContext } from '../context/SitesContext';
import { SALE_TYPE_FILTERS } from '../data/mockSales';
import { asList, useList, useQuery } from '../hooks/useApi';
import { dateTime, quantity } from '../market/format';
import { initialFilters, methods, offerPath, orderRestriction, pickupMethods, sorts, validPoint, type Filters, type Offer } from '../market/offers';
import type { Category } from '../market/purchases';

export function MapPage() {
  const { organizationId } = useSitesContext();
  const location = useLocation();
  return <OfferSearch key={location.key + organizationId} />;
}

function OfferSearch() {
  const { state, search } = useLocation();
  const { status, me } = useAuth();
  const navigate = useNavigate();
  const [filters, setFilters] = useState<Filters>(() => ({
    ...initialFilters, q: new URLSearchParams(search).get('q') ?? '',
    center: state?.center && validPoint(state.center) ? state.center : initialFilters.center,
  }));
  const [selectedId, select] = useState<string | null>(state?.offerId ?? null);
  const [ordering, setOrdering] = useState(false);
  const [geoError, setGeoError] = useState('');
  const [locating, setLocating] = useState(false);
  const categories = useQuery('/categories', asList<Category>, 0,
    status === 'anonymous' ? loadGuestCategories : loadCategories);
  const offers = useList<Offer>(offerPath(filters), 240);
  const options = new Map(categories.data?.map(item => [item.id, item.name]));
  if (categories.data?.length === 0) {
    for (const offer of offers.data ?? []) options.set(offer.category_id, offer.category_name);
    if (filters.category && !options.has(Number(filters.category))) {
      options.set(Number(filters.category), 'Выбранная категория');
    }
  }
  const active = offers.data?.find(item => item.request_item_id === selectedId);
  const currentCard = useRef<HTMLDivElement>(null);
  const admin = me?.user?.is_admin === true;

  useEffect(() => {
    if (active) currentCard.current?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  function update(patch: Partial<Filters>) {
    setFilters(prev => ({ ...prev, ...patch }));
    select(null);
    setOrdering(false);
  }

  function locate() {
    setGeoError('');
    if (!navigator.geolocation) return setGeoError('Геолокация недоступна. Выберите центр на карте.');
    setLocating(true);
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      setLocating(false);
      update({ center: { lat: coords.latitude, lon: coords.longitude } });
    }, () => {
      setLocating(false);
      setGeoError('Не удалось определить местоположение. Проверьте разрешение или нажмите на карту.');
    }, { timeout: 10000 });
  }

  return <div className={page + ' grid gap-4 lg:h-full lg:grid-cols-[minmax(340px,390px)_1fr] lg:grid-rows-[minmax(0,1fr)]'}>
    <aside className="contents lg:block lg:overflow-auto lg:pr-1">
      <section className={panel + ' grid gap-3'}>
        <div className={row}><h2 className="text-lg font-bold">Поиск на карте</h2>
          <button className={link} onClick={() => update(initialFilters)}>Сбросить</button></div>
        <input aria-label="Поиск материалов" placeholder="Название материала" type="search" maxLength={100}
          className={input} value={filters.q} onChange={event => update({ q: event.target.value })} />
        {categories.data ? <label>Категория
          <select className={input} value={filters.category} onChange={event => update({ category: event.target.value })}>
            <option value="">Все категории</option>
            {Array.from(options, ([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select>
          {!categories.data.length && <span className="text-xs text-gray-500">Категории из найденных предложений</span>}
        </label> : <Feedback {...categories} />}
        <div className="grid grid-cols-2 gap-2">
          <label className="min-w-0">Вид
            <select className={input} value={filters.saleType} onChange={event => update({ saleType: event.target.value as Filters['saleType'] })}>
              {SALE_TYPE_FILTERS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </label>
          <label className="min-w-0">Сортировка
            <select className={input} value={filters.sort} onChange={event => update({ sort: event.target.value as Filters['sort'] })}>
              {Object.entries(sorts).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </label>
        </div>
        <label>Радиус поиска · <strong>{filters.radius} км</strong>
          <input className="block h-7 w-full accent-green-600" type="range" min="1" max="100" value={filters.radius}
            onChange={event => update({ radius: event.target.valueAsNumber })} />
        </label>
        <button className={secondary} disabled={locating} onClick={locate}>{locating ? 'Определяем координаты…' : 'Моё местоположение'}</button>
        <Alert message={geoError} />
        <p className={muted}>Нажмите на карту, чтобы изменить центр поиска.</p>
      </section>
      <section className="order-3 grid gap-3 lg:mt-4">
        <h2 className="font-bold">Предложения {offers.data && '· ' + offers.data.length}</h2>
        {!offers.data ? <Feedback {...offers} /> : !offers.data.length ?
          <Empty>Ничего не найдено. Измените радиус или фильтры. {!admin && <Link className={link} to="/purchases/new">Создать покупку</Link>}</Empty> :
          offers.data.map(item => {
            const open = active === item;
            const reason = orderRestriction(item);
            return <div key={item.request_item_id} ref={open ? currentCard : undefined}
              className={'rounded-2xl border ' + (open ? selected : 'border-gray-200 bg-white hover:border-green-500')}>
              <button className="w-full p-4" aria-expanded={open} onClick={() => select(open ? null : item.request_item_id)}>
                <OfferSummary offer={item} />
              </button>
              {open && <div className="grid gap-2 border-t border-green-200 p-4">
                <strong>{item.category_name} · {item.owner_name}</strong>
                <p>{item.address_text}</p>
                {item.description && <p className="wrap-anywhere">{item.description}</p>}
                <p>Партия от {quantity(item.min_quantity, item.unit)}</p>
                {item.deadline_at && <p>До {dateTime(item.deadline_at)}</p>}
                <p className={muted}>{pickupMethods(item).map(key => methods[key]).join(' · ')}</p>
                {!admin && <>
                  <button className={primary} disabled={!!reason || locating} onClick={() => {
                    if (status === 'anonymous') {
                      saveReturnPath('/map');
                      navigate('/welcome');
                    } else setOrdering(true);
                  }}>Оформить заказ</button>
                  {reason && <p className="text-amber-900">{reason}</p>}
                </>}
              </div>}
            </div>;
          })}
      </section>
    </aside>
    <div onMouseDownCapture={focusMap} className="relative order-2 isolate h-[48dvh] overflow-hidden rounded-2xl border border-gray-200 lg:h-full">
      <OfferMap center={filters.center} radius={filters.radius} offers={offers.data ?? []} selected={active}
        onSelect={select} onCenter={center => update({ center })} />
    </div>
    {active && ordering && <OrderDialog offer={active} center={filters.center} close={() => setOrdering(false)} />}
  </div>;
}
