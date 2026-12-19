import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { cancelSale, getSale, updateSale } from '../api/salesEdit';
import type { SaleCardStatus, SaleDetail } from '../api/salesEdit';
import { useAuth } from '../auth/AuthContext';
import { redirectToKeycloak } from '../auth/keycloak';
import { saveReturnPath } from '../auth/returnPath';
import { menuRoleFromAuth } from '../config/nav';
import { useSitesContext } from '../context/SitesContext';
import type { SitesContextValue } from '../context/SitesContext';
import { displaySaleNumber, formatCalendarDate, formatClockTime, formatSaleDeadline, SALE_STATUS_LABELS, SALE_TYPE_LABELS } from '../data/mockSales';
import type { SalesContext } from '../data/mockSales';
import { UNIT_LABELS } from '../data/mockWarehouse';
import { buildLotPatch, cardActions, draftFromSale, EDIT_FIELDS, leavesSaleOnContextChange, removalNotice, saleError, saleMutationsLive } from '../sales/lotEdit';
import type { EditDraft, EditErrors } from '../sales/lotEdit';

const card = 'rounded-2xl border border-gray-200 bg-white p-4 md:p-6';
const button = 'min-h-11 rounded-xl px-4 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50';
const primary = `${button} bg-green-600 text-white enabled:hover:bg-green-700`;
const secondary = `${button} border border-gray-300 bg-white text-gray-900 enabled:hover:bg-gray-50`;
const danger = `${button} bg-red-600 text-white enabled:hover:bg-red-700`;
const backLink = 'inline-flex min-h-11 items-center gap-1 text-sm font-medium text-green-700 hover:text-green-800';
const columns = ['Позиция', 'Площадка', 'Количество к продаже', 'Свободный остаток', 'Цена за единицу, ₽', 'Мин. партия'];
const statusTone: Record<SaleCardStatus, string> = {
  active: 'bg-green-50 text-green-800',
  fulfilled: 'bg-blue-50 text-blue-800',
  cancelled: 'bg-gray-100 text-gray-700',
  blocked: 'bg-orange-50 text-orange-800',
  expired: 'bg-red-50 text-red-800',
};

function statusLabel(status: SaleCardStatus) {
  return status === 'expired' ? 'Истекла' : SALE_STATUS_LABELS[status];
}

function login(id: string) {
  saveReturnPath(`/sales/${encodeURIComponent(id)}`);
  redirectToKeycloak('login');
}

export function SaleEditPage({
  loadSale = getSale,
  saveSale = updateSale,
  cancelSaleRequest = cancelSale,
}: {
  loadSale?: typeof getSale;
  saveSale?: typeof updateSale;
  cancelSaleRequest?: typeof cancelSale;
} = {}) {
  const { id = '' } = useParams();
  const { status, me } = useAuth();
  const { organizationId, beforeContextChangeRef } = useSitesContext();
  const [openedOrganization] = useState(organizationId);
  const user = me?.user;
  const role = menuRoleFromAuth(user);

  useEffect(() => {
    if (status === 'anonymous') login(id);
  }, [status, id]);

  if (status === 'loading' || status === 'anonymous') {
    return <p role="status" className="p-6">{status === 'loading' ? 'Загрузка…' : 'Переход ко входу…'}</p>;
  }
  if (status === 'onboarding') return <Navigate to="/onboarding" replace />;
  if (user?.blocked_at) {
    return <div role="alert" className="p-6">
      <h2 className="text-xl font-semibold">Доступ заблокирован</h2>
      <p className="mt-2">{user.blocked_reason || 'Доступ к платформе ограничен'}</p>
    </div>;
  }
  if (!user || (role !== 'user' && role !== 'admin')) return <p role="alert" className="p-6">Нет доступа</p>;

  return (
    <SaleEditor
      key={JSON.stringify([id, user.id, organizationId, role])}
      id={id}
      userId={user.id}
      organizationId={organizationId}
      contextChanged={organizationId !== openedOrganization}
      canManage={role === 'user'}
      beforeContextChangeRef={beforeContextChangeRef}
      loadSale={loadSale}
      saveSale={saveSale}
      cancelSaleRequest={cancelSaleRequest}
    />
  );
}

type LoadState =
  | { state: 'loading' | 'unauthorized' }
  | { state: 'ready'; sale: SaleDetail }
  | { state: 'error' | 'forbidden' | 'notFound'; message: string };

function SaleEditor({
  id, userId, organizationId, contextChanged, canManage, beforeContextChangeRef,
  loadSale, saveSale, cancelSaleRequest,
}: SalesContext & {
  id: string;
  contextChanged: boolean;
  canManage: boolean;
  beforeContextChangeRef?: SitesContextValue['beforeContextChangeRef'];
  loadSale: typeof getSale;
  saveSale: typeof updateSale;
  cancelSaleRequest: typeof cancelSale;
}) {
  const [load, setLoad] = useState<LoadState>({ state: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [draft, setDraft] = useState<EditDraft>({});
  const [errors, setErrors] = useState<EditErrors>({});
  const [error, setError] = useState('');
  const [banner, setBanner] = useState('');
  const [pending, setPending] = useState<'save' | 'cancel' | null>(null);
  const savingRef = useRef(false);
  const cancellingRef = useRef(false);
  const mutation = useRef<AbortController | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const sale = load.state === 'ready' ? load.sale : null;
  const dirty = sale?.items.some((item) => EDIT_FIELDS.some((field) => draft[item.id][field] !== String(item[field])));

  useEffect(() => {
    const controller = new AbortController();
    void loadSale(id, { userId, organizationId }, controller.signal, { isAdmin: !canManage })
      .then((nextSale) => {
        if (controller.signal.aborted) return;
        setDraft(draftFromSale(nextSale));
        setLoad({ state: 'ready', sale: nextSale });
      })
      .catch((failure: unknown) => {
        const result = saleError(failure, 'load');
        if (controller.signal.aborted || result.state === 'aborted') return;
        setLoad(result);
        if (result.state === 'unauthorized') login(id);
      });
    return () => controller.abort();
  }, [id, userId, organizationId, attempt, canManage, loadSale]);

  useEffect(() => () => mutation.current?.abort(), []);

  useEffect(() => {
    if (!beforeContextChangeRef) return;
    beforeContextChangeRef.current = () =>
      !savingRef.current && !cancellingRef.current && (!dirty || window.confirm('Данные формы будут потеряны'));
    return () => { beforeContextChangeRef.current = null; };
  }, [beforeContextChangeRef, dirty]);

  const actions = sale && cardActions(sale, canManage);
  const notice = sale ? removalNotice(sale) : null;

  async function mutate(action: 'save' | 'cancel', event?: FormEvent) {
    event?.preventDefault();
    if (!sale || !actions?.visible || savingRef.current || cancellingRef.current) return;
    if (action === 'save' && !saleMutationsLive(sale)) return;
    if (action === 'save' ? actions.editReason : actions.cancelReason) return;
    const patch = action === 'save' ? buildLotPatch(sale, draft) : null;
    setError('');
    setBanner('');
    if (patch) {
      setErrors(patch.errors);
      if (!patch.body) return;
    }

    const controller = new AbortController();
    mutation.current = controller;
    const lock = action === 'save' ? savingRef : cancellingRef;
    lock.current = true;
    setPending(action);
    try {
      const context = { userId, organizationId };
      const nextSale = patch?.body
        ? await saveSale(id, context, patch.body, controller.signal)
        : await cancelSaleRequest(id, context, controller.signal);
      if (controller.signal.aborted) return;
      setDraft(draftFromSale(nextSale));
      setLoad({ state: 'ready', sale: nextSale });
      setErrors({});
      setBanner(action === 'save'
        ? 'Изменения сохранены'
        : (sale.sale_type === 'removal' ? 'Заявка снята с публикации' : 'Лот снят с публикации'));
    } catch (failure) {
      const result = saleError(failure, action, sale.sale_type);
      if (controller.signal.aborted || result.state === 'aborted') return;
      if (result.state === 'error') setError(result.message);
      else setLoad(result);
      if (result.state === 'unauthorized') login(id);
    } finally {
      mutation.current = null;
      lock.current = false;
      if (!controller.signal.aborted) {
        if (action === 'cancel') dialog.current?.close();
        setPending(null);
      }
    }
  }

  if (leavesSaleOnContextChange(contextChanged, load.state)) return <Navigate to="/sales" replace />;

  return (
    <section className="min-h-full bg-[#F2F2F7] p-4 md:p-6" aria-label="Карточка продажи">
      <div className="mx-auto max-w-6xl">
        <Link to="/sales" className={backLink}><span aria-hidden>←</span> К списку продаж</Link>
        {load.state === 'loading' && <p role="status" className="mt-4 text-sm text-gray-500">Загрузка…</p>}
        {load.state === 'unauthorized' && <p role="status" className="mt-4">Переход ко входу…</p>}
        {'message' in load && (
          <div className={`${card} mt-4`}>
            <p role="alert" className="font-semibold">{load.message}</p>
            {load.state === 'error' && (
              <button type="button" className={`${secondary} mt-4`} onClick={() => {
                setLoad({ state: 'loading' });
                setAttempt((value) => value + 1);
              }}>Повторить</button>
            )}
          </div>
        )}
        {sale && actions && (
          <form onSubmit={(event) => void mutate('save', event)} className="mt-3 space-y-5">
            <header className={`${card} flex flex-wrap items-start justify-between gap-4`}>
              <div>
                <h2 className="text-2xl font-bold text-gray-900">{SALE_TYPE_LABELS[sale.sale_type]} {displaySaleNumber(sale.id)}</h2>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                  <span className="rounded-full bg-sky-50 px-3 py-1 text-xs font-semibold text-sky-800">{sale.sale_type === 'removal' ? 'Заявка' : SALE_TYPE_LABELS.lot}</span>
                  <span className={`rounded-full px-3 py-1 text-xs font-semibold ${statusTone[sale.status]}`}>{statusLabel(sale.status)}</span>
                  <span className="text-gray-500">{sale.sale_type === 'removal' ? 'Создана' : 'Создан'} <time dateTime={sale.created_at}>{new Date(sale.created_at).toLocaleDateString('ru-RU')}</time></span>
                </div>
              </div>
              {actions.visible && (
                <div className="flex flex-wrap gap-3">
                  {sale.sale_type === 'removal' && (
                    <div>
                      <button type="button" className={secondary} disabled={Boolean(actions.cancelReason || pending)}
                        aria-describedby={actions.cancelReason ? 'sale-cancel-reason' : undefined}
                        onClick={() => dialog.current?.showModal()}>
                        Снять с публикации
                      </button>
                      {actions.cancelReason && <p id="sale-cancel-reason" className="mt-1 max-w-xs text-xs text-gray-600">{actions.cancelReason}</p>}
                    </div>
                  )}
                  <div>
                    <button type="submit" className={primary} disabled={Boolean(actions.editReason || pending)}
                      aria-describedby={actions.editReason ? 'sale-edit-reason' : undefined}>
                      {pending === 'save' ? 'Сохранение…' : 'Сохранить'}
                    </button>
                    {actions.editReason && <p id="sale-edit-reason" className="mt-1 max-w-xs text-xs text-gray-600">{actions.editReason}</p>}
                  </div>
                  {sale.sale_type === 'lot' && (
                    <div>
                      <button type="button" className={secondary} disabled={Boolean(actions.cancelReason || pending)}
                        aria-describedby={actions.cancelReason ? 'sale-cancel-reason' : undefined}
                        onClick={() => dialog.current?.showModal()}>
                        Снять с публикации
                      </button>
                      {actions.cancelReason && <p id="sale-cancel-reason" className="mt-1 text-xs text-gray-600">{actions.cancelReason}</p>}
                    </div>
                  )}
                </div>
              )}
            </header>

            {notice && <p role="status" className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-950">{notice}</p>}
            {banner && <p role="status" className="rounded-xl bg-green-50 px-4 py-3 text-sm text-green-800">{banner}</p>}
            {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

            {sale.sale_type === 'removal' && (
              <section className={card} aria-labelledby="sale-dates">
                <h3 id="sale-dates" className="font-semibold">Сроки</h3>
                <dl className="mt-3 grid gap-4 sm:grid-cols-3">
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-gray-500">Срок актуальности</dt>
                    <dd className="mt-1 text-sm text-gray-900">{formatSaleDeadline(sale)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-gray-500">Желаемая дата</dt>
                    <dd className="mt-1 text-sm text-gray-900">{formatCalendarDate(sale.desired_date)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-gray-500">Желаемое время</dt>
                    <dd className="mt-1 text-sm text-gray-900">{formatClockTime(sale.desired_time)}</dd>
                  </div>
                </dl>
              </section>
            )}

            <section className={card} aria-labelledby="sale-items">
              <h3 id="sale-items" className="font-semibold">{sale.sale_type === 'removal' ? 'Позиции' : 'Позиции лота'}</h3>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[790px] text-left text-sm">
                  <thead className="border-b border-gray-200 text-gray-500">
                    <tr>{columns.map((column) => <th key={column} scope="col" className="p-3 font-semibold">{column}</th>)}</tr>
                  </thead>
                  <tbody>
                    {sale.items.map((item) => (
                      <tr key={item.id} className="border-b border-gray-100 align-top last:border-0">
                        <th scope="row" className="p-3 font-medium">{item.title}</th>
                        <td className="p-3">{item.site_name}</td>
                        <td className="whitespace-nowrap p-3">{item.quantity.toLocaleString('ru-RU')} {UNIT_LABELS[item.unit]}</td>
                        <td className="whitespace-nowrap p-3">{item.free_quantity.toLocaleString('ru-RU')} {UNIT_LABELS[item.unit]}</td>
                        {EDIT_FIELDS.map((field, index) => {
                          const fieldError = errors[item.id]?.[field];
                          const errorId = `sale-${item.id}-${field}-error`;
                          return (
                            <td key={field} className="w-40 p-3">
                              {actions.visible ? (
                                <>
                                  <input inputMode="decimal" value={draft[item.id][field]}
                                    aria-label={`${columns[4 + index]} — ${item.title}`}
                                    aria-invalid={Boolean(fieldError)}
                                    aria-describedby={fieldError ? errorId : actions.editReason ? 'sale-edit-reason' : undefined}
                                    disabled={Boolean(actions.editReason || pending)}
                                    className={`h-11 w-full rounded-xl border px-3 outline-none focus:border-green-600 disabled:bg-gray-50 ${fieldError ? 'border-red-400' : 'border-gray-200'}`}
                                    onChange={(event) => {
                                      const value = event.target.value;
                                      setDraft((current) => ({ ...current, [item.id]: { ...current[item.id], [field]: value } }));
                                      setErrors((current) => ({ ...current, [item.id]: { ...current[item.id], [field]: undefined } }));
                                      setBanner('');
                                    }}
                                  />
                                  {fieldError && <p id={errorId} className="mt-1 text-xs text-red-600">{fieldError}</p>}
                                </>
                              ) : item[field].toLocaleString('ru-RU')}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className={card} aria-labelledby="sale-receiving">
              <h3 id="sale-receiving" className="font-semibold">Способы получения</h3>
              <p className="mt-2 text-sm text-gray-600">
                {[sale.pickup_available && 'Самовывоз', sale.delivery_available && 'Доставка продавца'].filter(Boolean).join(' · ') || '—'}
              </p>
            </section>
            <section className={card} aria-labelledby="sale-deals">
              <h3 id="sale-deals" className="font-semibold">{sale.sale_type === 'removal' ? 'Сделки' : 'Сделки по лоту'}</h3>
              {sale.has_deals ? (
                <p className="mt-2 rounded-xl bg-sky-50 px-4 py-3 text-sm text-sky-800">
                  {sale.sale_type === 'removal'
                    ? (sale.has_active_deals ? 'По заявке есть активные сделки' : 'По заявке есть сделки')
                    : (sale.has_active_deals ? 'По лоту есть активные сделки' : 'По лоту есть сделки')}
                </p>
              ) : <p className="mt-2 text-sm text-gray-600">Сделок нет</p>}
            </section>

            {actions.visible && (
              <dialog ref={dialog} aria-labelledby="sale-cancel-title" aria-describedby="sale-cancel-description"
                onCancel={(event) => { if (cancellingRef.current) event.preventDefault(); }}
                className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-2xl border border-gray-200 bg-white p-6 backdrop:bg-black/40">
                <h3 id="sale-cancel-title" className="text-xl font-semibold">
                  Снять {sale.sale_type === 'removal' ? 'заявку' : 'лот'} с публикации?
                </h3>
                <p id="sale-cancel-description" className="mt-3 text-sm text-gray-600">
                  {sale.sale_type === 'removal'
                    ? 'Статус изменится на «Отменена», заявка исчезнет с карты, а позиции вернутся на склад со статусом «Свободна». Действие необратимо.'
                    : 'Статус изменится на «Отменена», лот исчезнет с карты, а позиции вернутся на склад со статусом «Свободна». Действие необратимо.'}
                </p>
                <div className="mt-5 flex flex-wrap justify-end gap-3" aria-busy={pending === 'cancel'}>
                  <button type="button" autoFocus disabled={pending !== null} className={secondary}
                    onClick={() => { if (!cancellingRef.current) dialog.current?.close(); }}>Отмена</button>
                  <button type="button" disabled={pending !== null} className={danger} onClick={() => void mutate('cancel')}>
                    {pending === 'cancel' ? 'Снятие…' : 'Снять с публикации'}
                  </button>
                </div>
              </dialog>
            )}
          </form>
        )}
      </div>
    </section>
  );
}
