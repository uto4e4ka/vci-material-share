import { useCallback, useEffect } from 'react';
import { Link, useLocation, useOutletContext } from 'react-router-dom';
import { salesForContext } from '../api/salesList';
import { useAuth } from '../auth/AuthContext';
import { saveReturnPath } from '../auth/returnPath';
import { firstName } from '../auth/userName';
import { Icon, Pill, SectionTitle } from '../components/home/ui';
import { Snowflake } from '../components/NewYearDecor';
import { DealStatus } from '../components/market/DealStatus';
import { Empty, Feedback } from '../components/market/Feedback';
import { OfferSummary } from '../components/market/OfferSummary';
import { OrganizationList } from '../components/market/OrganizationList';
import { link, muted, page, panel, primary, row, secondary, stack } from '../components/market/styles';
import { useSitesContext } from '../context/SitesContext';
import { formatSaleDeadline, materialTitle, SALE_TYPE_LABELS } from '../data/mockSales';
import { UNIT_LABELS } from '../data/mockWarehouse';
import { asList, useList, useQuery } from '../hooks/useApi';
import { roles, type Deal } from '../market/deals';
import { money } from '../market/format';
import type { Offer } from '../market/offers';

interface Summary {
  sites_active: number; sites_total: number; warehouse_free: number; warehouse_total: number;
  sales_active: number; sales_lots: number; sales_removals: number; deals_active: number; purchases_active: number;
}
interface Task { id: string; title: string; subtitle: string; link: string }
const line = row + ' border-b border-gray-100 py-3 last:border-0 hover:text-green-700';

function Stats({ admin }: { admin: boolean }) {
  const result = useQuery<Summary>('/dashboard/summary');
  const data = result.data;
  if (!data) return <section className={panel}><Feedback {...result} /></section>;
  const cards = [
    ['Активные площадки', data.sites_active, 'Всего площадок ' + data.sites_total, '/sites', 'pin'],
    ['Свободно на складе', data.warehouse_free, 'Всего позиций ' + data.warehouse_total, '/warehouse', 'box'],
    ['Активные продажи', data.sales_active, 'Лотов ' + data.sales_lots + ' · Вывозов ' + data.sales_removals, '/sales', 'ruble'],
    ['Активные сделки', data.deals_active, 'Активных закупок ' + data.purchases_active, '/purchases?tab=deals', 'arrow'],
  ] as const;
  return <section aria-label="Сводка" className="grid grid-cols-2 gap-3 xl:grid-cols-4">
    {cards.map(([label, count, caption, href, icon]) => {
      const content = <>
        <Icon name={icon} className="absolute right-4 top-4 hidden size-5 text-green-600 sm:block" />
        <p className="font-medium text-gray-600 sm:pr-5">{label}</p>
        <p className="my-1 text-3xl font-bold tabular-nums">{count}</p>
        <p className="text-xs text-gray-500">{caption}</p>
      </>;
      if (admin && (href === '/sites' || href === '/warehouse')) {
        return <div key={href} className={panel + ' relative'}>{content}</div>;
      }
      return <Link key={href} to={href} className={panel + ' relative hover:border-green-500'}>{content}</Link>;
    })}
  </section>;
}

function Tasks() {
  const result = useQuery<{ items: Task[]; total: number }>('/dashboard/tasks');
  const tasks = result.data;
  return <section id="tasks" className={panel}>
    <SectionTitle title="Требуют вашего действия" right={tasks && <Pill tone={tasks.total ? 'orange' : 'gray'}>{tasks.total}</Pill>} />
    {!tasks ? <Feedback {...result} /> : !tasks.items?.length ? <Empty>Сейчас нет задач.</Empty> :
      tasks.items.map(task => <Link key={task.id} className={line}
        to={/^\/(?![/\\])/.test(task.link) ? task.link : '/'}>
        <div><strong>{task.title}</strong><p className={muted}>{task.subtitle}</p></div><Icon name="arrow" />
      </Link>)}
  </section>;
}

function ActiveSales({ userId }: { userId: string }) {
  const { organizationId } = useSitesContext();
  const parse = useCallback((value: unknown) =>
    salesForContext(asList(value), { userId, organizationId }), [organizationId, userId]);
  const result = useQuery('/requests?kind=sell&status=active', parse);
  return <section className={panel}>
    <SectionTitle title="Мои активные продажи" right={<Link className={link} to="/sales">Все продажи</Link>} />
    {!result.data ? <Feedback {...result} /> : !result.data.length ? <Empty>Активных продаж пока нет.</Empty> :
      result.data.map(sale => {
        const first = sale.items[0];
        return <Link key={sale.id} to={'/sales/' + encodeURIComponent(sale.id)} className={line}>
          <div><strong>{materialTitle(sale)}</strong>
            <p className={muted}>{SALE_TYPE_LABELS[sale.sale_type]} · {sale.deadline_at ? 'до ' + formatSaleDeadline(sale) : 'Без срока'}</p>
          </div>
          {first && <strong>{money(first.price_per_unit)}/{UNIT_LABELS[first.unit]}</strong>}
        </Link>;
      })}
  </section>;
}

function Nearby() {
  const result = useList<Offer>('/offers?limit=6');
  return <section className={panel}>
    <SectionTitle title="Предложения рядом" right={<Link className={link} to="/map">Открыть карту →</Link>} />
    {!result.data ? <Feedback {...result} /> : !result.data.length ? <Empty>Нет активных предложений.</Empty> :
      <div className="mt-4 grid gap-3 lg:grid-cols-2 2xl:grid-cols-3">
        {result.data.slice(0, 6).map(offer => <Link key={offer.request_item_id} to="/map"
          state={{ offerId: offer.request_item_id, center: { lat: offer.lat, lon: offer.lon } }}
          className="rounded-xl border border-gray-200 p-3 hover:border-green-500"><OfferSummary offer={offer} /></Link>)}
      </div>}
  </section>;
}

function RecentDeals() {
  const result = useList<Deal>('/deals?status=all');
  return <section className={panel}>
    <SectionTitle title="Последние сделки" right={<Link className={link} to="/purchases?tab=deals">Все сделки</Link>} />
    {!result.data ? <Feedback {...result} /> : !result.data.length ? <Empty>Сделок пока нет.</Empty> :
      result.data.toSorted((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)).slice(0, 5).map(deal =>
        <Link key={deal.id} className={line} to={'/deals/' + encodeURIComponent(deal.id)}>
          <div><strong>{deal.item_title}</strong><p className={muted}>{roles[deal.my_role]} · {money(deal.total_price)}</p></div>
          <DealStatus status={deal.status} />
        </Link>)}
  </section>;
}

export function HomePage() {
  const { status, me } = useAuth();
  const newYearEnabled = useOutletContext<boolean | undefined>() ?? true;
  const newYearBadge = newYearEnabled && (
    <span className="new-year-badge">
      <Snowflake className="w-5 h-5 text-green-600" />
      С наступающим Новым годом!
    </span>
  );
  const { hash } = useLocation();
  useEffect(() => {
    if (hash === '#tasks') document.getElementById('tasks')?.scrollIntoView();
  }, [hash]);
  const name = firstName(me?.user?.full_name ?? me?.name);
  const guest = status === 'anonymous';
  const admin = me?.user?.is_admin === true;
  return <div className={page}><div className={stack}>
    {guest ? <section className={panel + ' flex flex-wrap items-center justify-between gap-6 md:p-8'}>
      <div><div className="flex flex-wrap items-center gap-x-3 gap-y-2"><h1 className="text-2xl font-bold md:text-3xl">Остатки стройматериалов рядом</h1>{newYearBadge}</div>
        <p className="mt-2 text-gray-600">Найдите материал на карте. Войдите, чтобы оформить заказ или выставить остатки на продажу.</p></div>
      <div className="flex flex-wrap gap-2">
        <Link to="/welcome" onClick={() => saveReturnPath('/')} className={secondary}>Войти</Link>
        <Link to="/map" className={primary}><Icon name="pin" />Открыть карту</Link>
      </div>
    </section> : <div className={row}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2"><h1 className="text-2xl font-bold md:text-[28px]">Добрый день{name ? ', ' + name : ''}</h1>{newYearBadge}</div>
      {admin ? <Link className={primary} to="/admin">Администрирование</Link> : <div className="flex flex-wrap gap-2">
        <Link className={primary} to="/warehouse/new"><Icon name="plus" />Добавить позицию</Link>
        <Link className={secondary} to="/sales/new">Создать продажу</Link>
        <Link className={secondary} to="/purchases/new">Создать покупку</Link>
      </div>}
    </div>}
    {!guest && me?.user && <>
      <Stats admin={admin} />
      <div className="grid gap-5 xl:grid-cols-2"><Tasks /><ActiveSales userId={me.user.id} /></div>
    </>}
    <Nearby />
    {!guest && <div className="grid gap-5 xl:grid-cols-2">
      <RecentDeals />
      <section className={panel}>
        <SectionTitle title="Мои организации" right={<Link className={link} to="/organizations">Управление</Link>} />
        <OrganizationList />
      </section>
    </div>}
  </div></div>;
}
