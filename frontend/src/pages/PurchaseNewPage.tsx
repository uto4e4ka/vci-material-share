import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { loadCategories } from '../api/categories';
import { useAuth } from '../auth/AuthContext';
import { Alert, Denied, Empty, Feedback } from '../components/market/Feedback';
import { PointPicker } from '../components/market/PointPicker';
import { danger, input, link, muted, page, panel, primary, row, secondary, stack, title } from '../components/market/styles';
import { useSitesContext } from '../context/SitesContext';
import { UNIT_LABELS } from '../data/mockWarehouse';
import { asList, useContextGuard, useMutation, useQuery } from '../hooks/useApi';
import { buildPurchase, leaves, localDate, type Category, type DraftItem, type PurchaseDraft } from '../market/purchases';

const blank: DraftItem = { category: '', quantity: '', unit: 'kg' };
const initial: PurchaseDraft = { point: null, radius: 20, deadline: '', date: '', time: '', comment: '', items: [blank] };

export function PurchaseNewPage() {
  const { me } = useAuth();
  const { organizationId } = useSitesContext();
  if (me?.user?.is_admin) return <Denied />;
  return <PurchaseForm key={organizationId} />;
}

function PurchaseForm() {
  const navigate = useNavigate();
  const { organizationId } = useSitesContext();
  const categories = useQuery('/categories', asList<Category>, 0, loadCategories);
  const options = leaves(categories.data ?? []);
  const [draft, setDraft] = useState(initial);
  const [validation, setValidation] = useState('');
  const mutation = useMutation();
  useContextGuard(draft !== initial, mutation.busy);

  function change(patch: Partial<PurchaseDraft>) {
    setValidation('');
    mutation.clearError();
    setDraft({ ...draft, ...patch });
  }
  function changeItem(index: number, patch: Partial<DraftItem>) {
    change({ items: draft.items.map((item, i) => i === index ? { ...item, ...patch } : item) });
  }

  return <div className={page}>
    <form className={stack + ' max-w-6xl'} onSubmit={event => {
      event.preventDefault();
      const result = buildPurchase(draft, options);
      if (!result.body) return setValidation(result.error);
      void mutation.send<{ matched_deals_count: number }>('/purchases', result.body, purchase =>
        navigate('/purchases', { replace: true, state: { matched: purchase.matched_deals_count, organizationId } }));
    }}>
      <div className={row}><h2 className={title}>Создать покупку</h2><Link className={link} to="/purchases">К закупкам</Link></div>
      <div className="grid gap-5 lg:grid-cols-2">
        <section className={panel + ' grid gap-3'}>
          <h3 className="text-lg font-semibold">Точка получения</h3>
          <PointPicker point={draft.point} onChange={point => change({ point })} />
          <label>Радиус поиска · <strong>{draft.radius} км</strong>
            <input type="range" min="1" max="100" className="block h-8 w-full accent-green-600"
              value={draft.radius} onChange={event => change({ radius: event.target.valueAsNumber })} />
          </label>
        </section>
        <section className={panel + ' grid content-start gap-4'}>
          <h3 className="text-lg font-semibold">Сроки и пожелания</h3>
          <label>Срок актуальности<input className={input} required type="datetime-local" value={draft.deadline}
            onChange={event => change({ deadline: event.target.value })} /></label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="min-w-0">Желаемая дата<input className={input} required type="date" min={localDate(new Date())}
              max={draft.deadline.slice(0, 10)} value={draft.date} onChange={event => change({ date: event.target.value })} /></label>
            <label className="min-w-0">Время (необязательно)<input className={input} type="time" value={draft.time}
              onChange={event => change({ time: event.target.value })} /></label>
          </div>
          <label>Комментарий<textarea className={input} rows={4} value={draft.comment}
            onChange={event => change({ comment: event.target.value })} /></label>
        </section>
      </div>
      <section className={panel + ' grid gap-4'}>
        <h3 className="text-lg font-semibold">Материалы</h3>
        {!categories.data ? <Feedback {...categories} /> : !options.length ? <Empty>Нет доступных конечных категорий.</Empty> :
          draft.items.map((item, index) => <fieldset key={index} className="grid items-end gap-3 border-b border-gray-100 pb-4 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_auto]">
            <legend className="sr-only">Позиция {index + 1}</legend>
            <label className="min-w-0">Категория
              <select className={input} required value={item.category} onChange={event => changeItem(index, { category: event.target.value })}>
                <option value="">Выберите категорию</option>
                {options.map(c => <option key={c.id} value={c.id}
                  disabled={draft.items.some((other, i) => i !== index && other.category === String(c.id))}>{c.name}</option>)}
              </select>
            </label>
            <label>Количество<input required className={input} inputMode="decimal" value={item.quantity}
              onChange={event => changeItem(index, { quantity: event.target.value })} /></label>
            <label>Единица измерения
              <select className={input} value={item.unit} onChange={event => changeItem(index, { unit: event.target.value as DraftItem['unit'] })}>
                {Object.entries(UNIT_LABELS).map(([code, label]) => <option key={code} value={code}>{label}</option>)}
              </select>
            </label>
            <button type="button" className={danger} disabled={draft.items.length === 1} title={draft.items.length === 1 ? 'Нужна хотя бы одна позиция' : undefined}
              onClick={() => change({ items: draft.items.filter((_, i) => i !== index) })}>Удалить</button>
          </fieldset>)}
        <div className={row}>
          <button type="button" className={secondary} disabled={draft.items.length >= options.length}
            onClick={() => change({ items: [...draft.items, blank] })}>Добавить позицию</button>
          <p className={muted}>Нужна хотя бы одна позиция. Каждую категорию можно добавить один раз.</p>
        </div>
      </section>
      <Alert message={validation || mutation.error} />
      <div className="flex flex-wrap justify-end gap-3">
        <Link className={secondary} to="/purchases">Отмена</Link>
        <button className={primary} disabled={!options.length || mutation.busy}>{mutation.busy ? 'Подбираем предложения…' : 'Создать покупку'}</button>
      </div>
    </form>
  </div>;
}
