import { useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { Pill } from '../components/home/ui';
import { DealStatus } from '../components/market/DealStatus';
import { Alert, Empty, Feedback } from '../components/market/Feedback';
import { danger, input, link, muted, page, panel, primary, row, secondary, stack, title } from '../components/market/styles';
import { useSitesContext } from '../context/SitesContext';
import { SALE_STATUS_FILTERS, SALE_STATUS_LABELS, type SaleStatus } from '../data/mockSales';
import type { WarehouseUnit } from '../data/mockWarehouse';
import { useList, useMutation } from '../hooks/useApi';
import { roles, type Deal } from '../market/deals';
import { dateTime, money, quantity } from '../market/format';

interface Purchase {
  id: string; status: SaleStatus; radius_km: number; deadline_at: string; deals_count: number;
  items: { category_id: number; category_name: string; quantity: number; unit: WarehouseUnit }[];
}

export function PurchasesPage() {
  const [params, setParams] = useSearchParams();
  const { state } = useLocation();
  const { organizationId } = useSitesContext();
  const { me } = useAuth();
  const deals = params.get('tab') === 'deals';
  return <div className={page}><div className={stack}>
    <div className={row}>
      <nav className="flex flex-wrap gap-2">
        <button className={deals ? secondary : primary} aria-pressed={!deals} onClick={() => setParams({})}>Мои закупки</button>
        <button className={deals ? primary : secondary} aria-pressed={deals} onClick={() => setParams({ tab: 'deals' })}>Мои сделки</button>
      </nav>
      {!me?.user?.is_admin && <Link className={primary} to="/purchases/new">Создать покупку</Link>}
    </div>
    {Number.isInteger(state?.matched) && state.organizationId === organizationId && <div role="status" className={row + ' rounded-xl bg-green-50 p-4 text-green-800'}>
      Закупка создана. Подобрано предложений — {state.matched}.
      <Link to="/purchases?tab=deals" className={link}>Перейти к сделкам</Link>
    </div>}
    {deals ? <Deals /> : <Purchases key={organizationId} />}
  </div></div>;
}

function Purchases() {
  const [status, setStatus] = useState('all');
  const result = useList<Purchase>('/purchases?status=' + status);
  const mutation = useMutation();
  const { me } = useAuth();
  return <section className={panel + ' grid gap-3'}>
    <div className={row}><h2 className={title}>Мои закупки</h2>
      <select aria-label="Статус закупки" className={input + ' sm:max-w-52'} value={status} onChange={event => setStatus(event.target.value)}>
        {SALE_STATUS_FILTERS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
    <Alert message={mutation.error} />
    {!result.data ? <Feedback {...result} /> : !result.data.length ? <Empty>Закупок с таким статусом пока нет.</Empty> :
      result.data.map(purchase => <article key={purchase.id} className={row + ' border-t border-gray-100 py-4'}>
        <div className="grid gap-1">
          {purchase.items.map(item => <h3 key={item.category_id} className="font-semibold">{item.category_name} · {quantity(item.quantity, item.unit)}</h3>)}
          <p className={muted}>{purchase.radius_km} км · До {dateTime(purchase.deadline_at)}</p>
          <p>Найдено сделок — {purchase.deals_count}</p>
        </div>
        <Pill tone={purchase.status === 'active' ? 'green' : 'gray'}>{SALE_STATUS_LABELS[purchase.status]}</Pill>
        {!me?.user?.is_admin && <div>
          <button className={danger} disabled={mutation.busy || purchase.status !== 'active'} onClick={() => {
            if (window.confirm('Отменить закупку и ожидающие предложения?')) {
              void mutation.send('/purchases/' + encodeURIComponent(purchase.id) + '/cancel', undefined, result.retry);
            }
          }}>Отменить</button>
          {purchase.status !== 'active' && <p className="mt-1 text-xs text-gray-500">Отменить можно только активную закупку.</p>}
        </div>}
      </article>)}
  </section>;
}

function Deals() {
  const [role, setRole] = useState('all');
  const [status, setStatus] = useState('all');
  const result = useList<Deal>('/deals?role=' + role + '&status=' + status);
  return <section className={panel}>
    <div className={row}>
      <h2 className={title}>Мои сделки</h2>
      <div className="grid grid-cols-2 gap-3">
        <label>Роль<select className={input} value={role} onChange={event => setRole(event.target.value)}>
          <option value="all">Все</option><option value="buyer">Покупатель</option><option value="seller">Продавец</option>
        </select></label>
        <label>Статус<select className={input} value={status} onChange={event => setStatus(event.target.value)}>
          <option value="all">Все</option><option value="active">Активные</option>
          <option value="completed">Завершённые</option><option value="cancelled">Отменённые</option>
        </select></label>
      </div>
    </div>
    {!result.data ? <Feedback {...result} /> : !result.data.length ? <Empty>Сделок с такими параметрами нет.</Empty> :
      <div className="mt-4 overflow-auto"><table className="w-full min-w-[660px] text-left">
        <thead className="text-gray-500"><tr>{['Материал', 'Роль', 'Сумма', 'Статус', 'Создана'].map(name =>
          <th key={name} className="p-3 font-medium">{name}</th>)}</tr></thead>
        <tbody>{result.data.map(deal => <tr key={deal.id} className="border-t border-gray-100 hover:bg-green-50/50">
          <td className="p-3"><Link className={link} to={'/deals/' + encodeURIComponent(deal.id)}>{deal.item_title}</Link></td>
          <td className="p-3">{roles[deal.my_role]}</td><td className="p-3">{money(deal.total_price)}</td>
          <td className="p-3"><DealStatus status={deal.status} /></td><td className="p-3">{dateTime(deal.created_at)}</td>
        </tr>)}</tbody>
      </table></div>}
  </section>;
}
