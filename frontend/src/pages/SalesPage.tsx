import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ApiError } from '../api/client';
import { getSales } from '../api/sales';
import { cancelLot, type SaleCanceller } from '../api/salesCancel';
import { useAuth } from '../auth/AuthContext';
import { redirectToKeycloak } from '../auth/keycloak';
import { saveReturnPath } from '../auth/returnPath';
import { menuRoleFromAuth } from '../config/nav';
import { useSitesContext } from '../context/SitesContext';
import { UNIT_LABELS } from '../data/mockWarehouse';
import {
  SALE_STATUS_FILTERS,
  SALE_STATUS_LABELS,
  SALE_TYPE_FILTERS,
  SALE_TYPE_LABELS,
  displaySaleNumber,
  formatSaleDeadline,
  materialTitle,
  unpublishLockedHint,
  type Sale,
  type SaleStatusFilter,
  type SaleTypeFilter,
  type SalesContext,
  type SalesLoader,
} from '../data/mockSales';
import { lotCancellationAction, lotCancellationFailure } from '../sales/lotCancellation';

const primary =
  'inline-flex min-h-11 items-center justify-center rounded-xl bg-green-600 px-4 text-sm font-semibold text-white hover:bg-green-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-600';
const secondary =
  'inline-flex min-h-11 items-center justify-center rounded-xl border border-gray-300 bg-white px-4 text-sm font-semibold text-gray-900 hover:bg-gray-50 disabled:cursor-not-allowed disabled:border-gray-200 disabled:bg-gray-50 disabled:text-gray-400';
const selectClass =
  'min-h-11 rounded-xl border border-gray-200 bg-white px-3 text-sm text-gray-900 outline-none focus:border-green-600 disabled:opacity-50';

const columns = [
  '№',
  'Вид',
  'Название материала',
  'Количество (остаток)',
  'Цена за единицу',
  'Мин. партия',
  'Площадка',
  'Статус',
  'Срок',
  'Действия',
] as const;

type Result =
  | { status: 'loading' | 'error' | 'forbidden' | 'unauthorized' }
  | { status: 'ready'; items: Sale[] };

const statusTone: Record<Sale['status'], string> = {
  active: 'bg-green-50 text-green-800',
  fulfilled: 'bg-blue-50 text-blue-800',
  expired: 'bg-gray-200 text-gray-600',
  cancelled: 'bg-gray-100 text-gray-700',
  blocked: 'bg-orange-50 text-orange-800',
};

function formatQty(value: number, unit: Sale['items'][number]['unit']): string {
  return `${value.toLocaleString('ru-RU', { maximumFractionDigits: 2 })} ${UNIT_LABELS[unit]}`;
}

function formatMoney(value: number, unit: Sale['items'][number]['unit']): string {
  return `${value.toLocaleString('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₽/${UNIT_LABELS[unit]}`;
}

function quantityCell(sale: Sale): string {
  if (sale.items.length === 0) return '—';
  if (sale.items.length === 1) {
    const item = sale.items[0];
    if (item.free_quantity !== item.quantity) {
      return `${formatQty(item.free_quantity, item.unit)} / ${formatQty(item.quantity, item.unit)}`;
    }
    return formatQty(item.quantity, item.unit);
  }
  const first = sale.items[0];
  const reserved = first.quantity - first.free_quantity;
  if (reserved > 0) {
    return `${formatQty(first.free_quantity, first.unit)} / ${formatQty(first.quantity, first.unit)}`;
  }
  return formatQty(first.quantity, first.unit);
}

function reservedHint(sale: Sale): string | null {
  const first = sale.items[0];
  if (!first) return null;
  const reserved = first.quantity - first.free_quantity;
  if (reserved <= 0) return null;
  return `${reserved.toLocaleString('ru-RU', { maximumFractionDigits: 2 })} в резерве`;
}

export function SalesPage({ loadSales = getSales, cancelSale = cancelLot }: {
  loadSales?: SalesLoader;
  cancelSale?: SaleCanceller;
} = {}) {
  const { status, me } = useAuth();
  const { organizationId } = useSitesContext();

  useEffect(() => {
    if (status === 'anonymous') {
      saveReturnPath('/sales');
      redirectToKeycloak('login');
    }
  }, [status]);

  if (status === 'loading' || status === 'anonymous') {
    return (
      <p role="status" className="p-6">
        {status === 'loading' ? 'Загрузка…' : 'Переход ко входу…'}
      </p>
    );
  }

  const role = menuRoleFromAuth(me?.user);
  const blocked = me?.user;

  if (blocked?.blocked_at) {
    return (
      <div role="alert" className="p-6">
        <h2 className="text-xl font-semibold">Доступ заблокирован</h2>
        <p className="mt-2">{blocked.blocked_reason || 'Доступ к платформе ограничен'}</p>
      </div>
    );
  }

  if (!me?.user || (role !== 'user' && role !== 'admin')) {
    return (
      <p role="alert" className="p-6">
        Нет доступа
      </p>
    );
  }

  return (
    <SalesList
      key={`${me.user.id}:${organizationId ?? 'personal'}:${role}`}
      context={{ userId: me.user.id, organizationId }}
      loadSales={loadSales}
      cancelSale={cancelSale}
      canManage={role === 'user'}
    />
  );
}

function publishedMessage(state: unknown): boolean {
  return Boolean(state && typeof state === 'object' && 'message' in state && state.message === 'Лот опубликован');
}

function SalesList({
  context,
  loadSales,
  cancelSale,
  canManage,
}: {
  context: SalesContext;
  loadSales: SalesLoader;
  cancelSale: SaleCanceller;
  canManage: boolean;
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const published = publishedMessage(location.state);
  const [attempt, setAttempt] = useState(0);
  const [typeFilter, setTypeFilter] = useState<SaleTypeFilter>('all');
  const [statusFilter, setStatusFilter] = useState<SaleStatusFilter>('all');
  const [selectedLot, setSelectedLot] = useState<Sale | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [cancelNotice, setCancelNotice] = useState<{ success: boolean; message: string } | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancellingRef = useRef<AbortController | null>(null);

  // SalesList remounts when the organization, user or role changes.
  useEffect(() => () => cancellingRef.current?.abort(), []);

  useEffect(() => {
    if (selectedLot) dialogRef.current?.showModal();
  }, [selectedLot]);

  function openCancelDialog(sale: Sale) {
    setCancelNotice(null);
    setSelectedLot(sale);
  }

  async function confirmCancellation() {
    if (!selectedLot || cancellingRef.current) return;

    const controller = new AbortController();
    cancellingRef.current = controller;
    setCancelling(true);
    try {
      await cancelSale(selectedLot.id, context.organizationId, controller.signal);
      if (controller.signal.aborted) return;
      const removed = selectedLot.sale_type === 'removal';
      setCancelNotice({
        success: true,
        message: removed ? 'Заявка снята с публикации' : 'Лот снят с публикации',
      });
      setAttempt((value) => value + 1);
    } catch (error) {
      if (controller.signal.aborted) return;
      const failure = lotCancellationFailure(error, selectedLot.sale_type);
      if (failure.kind === 'login') {
        saveReturnPath('/sales');
        redirectToKeycloak('login');
      } else {
        setCancelNotice({ success: false, message: failure.message });
      }
    } finally {
      cancellingRef.current = null;
      if (!controller.signal.aborted) {
        dialogRef.current?.close();
        setCancelling(false);
      }
    }
  }

  useEffect(() => {
    if (!published) return;
    const timer = window.setTimeout(() => navigate('/sales', { replace: true, state: null }), 4000);
    return () => window.clearTimeout(timer);
  }, [published, navigate]);

  return (
    <section className="min-h-full bg-[#F2F2F7] p-4 md:p-6" aria-label="Продажи">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="mr-auto text-xl font-bold text-gray-900">Продажи</h2>
        {canManage && (
          <Link to="/sales/new" className={primary}>
            Создать
          </Link>
        )}
      </div>
      {published && (
        <p role="status" className="mt-4 rounded-xl bg-green-50 px-4 py-3 text-sm font-semibold text-green-800">
          Лот опубликован
        </p>
      )}
      {cancelNotice && (
        <p
          role={cancelNotice.success ? 'status' : 'alert'}
          className={`mt-4 rounded-xl px-4 py-3 text-sm font-semibold ${cancelNotice.success
            ? 'bg-green-50 text-green-800'
            : 'bg-red-50 text-red-800'}`}
        >
          {cancelNotice.message}
        </p>
      )}

      <div className="mt-5 flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-xs font-semibold uppercase tracking-wide text-gray-500">
          Вид
          <select
            className={selectClass}
            value={typeFilter}
            onChange={(event) => setTypeFilter(event.target.value as SaleTypeFilter)}
            aria-label="Фильтр по виду"
          >
            {SALE_TYPE_FILTERS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs font-semibold uppercase tracking-wide text-gray-500">
          Статус
          <select
            className={selectClass}
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value as SaleStatusFilter)}
            aria-label="Фильтр по статусу"
          >
            {SALE_STATUS_FILTERS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <SalesContent
        key={`${attempt}:${typeFilter}:${statusFilter}`}
        context={context}
        loadSales={loadSales}
        typeFilter={typeFilter}
        statusFilter={statusFilter}
        canManage={canManage}
        retry={() => setAttempt((value) => value + 1)}
        resetFilters={() => {
          setTypeFilter('all');
          setStatusFilter('all');
        }}
        openSale={(id) => navigate(`/sales/${encodeURIComponent(id)}`)}
        openCancelDialog={openCancelDialog}
      />
      <dialog
        ref={dialogRef}
        aria-labelledby="sales-cancel-title"
        aria-describedby="sales-cancel-description"
        onCancel={(event) => {
          if (cancellingRef.current) event.preventDefault();
        }}
        onClose={() => setSelectedLot(null)}
        className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-2xl border border-gray-200 p-6 backdrop:bg-black/40"
      >
        <h2 id="sales-cancel-title" className="text-xl font-semibold">
          Снять {selectedLot?.sale_type === 'removal' ? 'заявку' : 'лот'} {selectedLot && displaySaleNumber(selectedLot.id)} с публикации?
        </h2>
        <p id="sales-cancel-description" className="mt-3 text-gray-700">
          {selectedLot?.sale_type === 'removal'
            ? 'Статус изменится на «Отменена», заявка исчезнет с карты, а позиции вернутся на склад со статусом «Свободна». Действие необратимо.'
            : 'Статус изменится на «Отменена», лот исчезнет с карты, а позиции вернутся на склад со статусом «Свободна». Действие необратимо.'}
        </p>
        <div className="mt-5 flex flex-wrap justify-end gap-3" aria-busy={cancelling}>
          <button type="button" className={secondary} disabled={cancelling} onClick={() => dialogRef.current?.close()}>
            Отмена
          </button>
          <button
            type="button"
            className="min-h-11 rounded-xl bg-red-600 px-4 text-sm font-semibold text-white hover:bg-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 disabled:cursor-not-allowed disabled:opacity-50"
            disabled={cancelling}
            onClick={() => void confirmCancellation()}
          >
            {cancelling ? 'Снятие…' : 'Снять с публикации'}
          </button>
        </div>
      </dialog>
    </section>
  );
}

function SalesContent({
  context,
  loadSales,
  typeFilter,
  statusFilter,
  canManage,
  retry,
  resetFilters,
  openSale,
  openCancelDialog,
}: {
  context: SalesContext;
  loadSales: SalesLoader;
  typeFilter: SaleTypeFilter;
  statusFilter: SaleStatusFilter;
  canManage: boolean;
  retry: () => void;
  resetFilters: () => void;
  openSale: (id: string) => void;
  openCancelDialog: (sale: Sale) => void;
}) {
  const [result, setResult] = useState<Result>({ status: 'loading' });
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const { userId, organizationId } = context;
  const query = useMemo(
    () => ({ sale_type: typeFilter, status: statusFilter }),
    [typeFilter, statusFilter],
  );
  const filtersActive = typeFilter !== 'all' || statusFilter !== 'all';

  useEffect(() => {
    const controller = new AbortController();
    void loadSales({ userId, organizationId }, query, controller.signal)
      .then((items) => {
        if (!controller.signal.aborted) setResult({ status: 'ready', items });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted || (error instanceof DOMException && error.name === 'AbortError')) {
          return;
        }
        if (error instanceof ApiError && error.status === 401) {
          saveReturnPath('/sales');
          redirectToKeycloak('login');
          setResult({ status: 'unauthorized' });
          return;
        }
        setResult({ status: error instanceof ApiError && error.status === 403 ? 'forbidden' : 'error' });
      });
    return () => controller.abort();
  }, [userId, organizationId, loadSales, query]);

  if (result.status === 'forbidden') {
    return (
      <p role="alert" className="mt-5 p-6">
        Нет доступа
      </p>
    );
  }
  if (result.status === 'unauthorized') {
    return (
      <p role="status" className="mt-5 p-6">
        Переход ко входу…
      </p>
    );
  }
  if (result.status === 'error') {
    return (
      <div role="alert" className="mt-5 rounded-2xl border border-gray-200 bg-white p-8 text-center">
        <p className="font-semibold text-gray-900">Не удалось загрузить продажи</p>
        <button type="button" onClick={retry} className={`${secondary} mt-4`}>
          Повторить
        </button>
      </div>
    );
  }

  if (result.status === 'ready' && result.items.length === 0 && !filtersActive) {
    return (
      <div role="status" className="mt-5 rounded-2xl border border-gray-200 bg-white p-8 text-center">
        <p className="font-semibold text-gray-900">Продаж пока нет</p>
        <p className="mt-2 text-sm text-gray-500">
          У вас пока нет продаж. Выставьте материал со склада: создайте лот или заявку на вывоз
        </p>
        {canManage && (
          <Link to="/sales/new" className={`${primary} mt-4`}>
            Создать
          </Link>
        )}
      </div>
    );
  }

  if (result.status === 'ready' && result.items.length === 0 && filtersActive) {
    return (
      <div role="status" className="mt-5 rounded-2xl border border-gray-200 bg-white p-8 text-center">
        <p className="font-semibold text-gray-900">Нет продаж с такими параметрами</p>
        <button type="button" onClick={resetFilters} className={`${secondary} mt-4`}>
          Сбросить фильтр
        </button>
      </div>
    );
  }

  const items = result.status === 'ready' ? result.items : null;

  return (
    <div className="mt-5 overflow-x-auto rounded-2xl border border-gray-200 bg-white" aria-busy={items === null}>
      {items === null && (
        <p role="status" className="sr-only">
          Загрузка продаж…
        </p>
      )}
      <table className="w-full min-w-[1100px] text-left text-sm">
        <caption className="sr-only">Продажи активного контекста</caption>
        <thead className="border-b border-gray-200 text-gray-500">
          <tr>
            {columns.map((column) => (
              <th key={column} scope="col" className="p-4 font-semibold">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {items === null
            ? Array.from({ length: 4 }, (_, row) => (
                <tr key={row} aria-hidden="true">
                  {columns.map((column) => (
                    <td key={column} className="p-4">
                      <span className="block h-5 animate-pulse rounded bg-gray-100 motion-reduce:animate-none" />
                    </td>
                  ))}
                </tr>
              ))
            : items.map((sale) => {
                const first = sale.items[0];
                const multi = sale.items.length > 1;
                const expanded = expandedId === sale.id;
                const cancelAction = lotCancellationAction(canManage, sale);
                const unpublishLocked = cancelAction === 'locked';
                const lockedHint = unpublishLockedHint(sale.sale_type);
                const expired = sale.status === 'expired';
                return (
                  <tr
                    key={sale.id}
                    onClick={() => openSale(sale.id)}
                    className={`cursor-pointer border-b border-gray-100 last:border-0 ${expired
                      ? 'bg-gray-100 text-gray-500'
                      : 'hover:bg-green-50/50 focus-within:bg-green-50/50'}`}
                  >
                    <th scope="row" className={`whitespace-nowrap p-4 font-semibold ${expired ? 'text-gray-500' : 'text-gray-900'}`}>
                      <Link
                        to={`/sales/${encodeURIComponent(sale.id)}`}
                        onClick={(event) => event.stopPropagation()}
                        className="inline-flex min-h-11 items-center rounded focus-visible:outline-2 focus-visible:outline-green-600"
                      >
                        {displaySaleNumber(sale.id)}
                      </Link>
                    </th>
                    <td className="p-4">
                      <span className="inline-flex rounded-full bg-sky-50 px-3 py-1 text-xs font-semibold text-sky-800">
                        {SALE_TYPE_LABELS[sale.sale_type]}
                      </span>
                    </td>
                    <td className={`p-4 ${expired ? 'text-gray-500' : 'text-gray-900'}`}>
                      <div className="font-medium">{materialTitle(sale)}</div>
                      {multi && (
                        <button
                          type="button"
                          className="mt-1 text-xs font-semibold text-green-700 hover:text-green-800"
                          aria-expanded={expanded}
                          onClick={(event) => {
                            event.stopPropagation();
                            setExpandedId((current) => (current === sale.id ? null : sale.id));
                          }}
                        >
                          {expanded ? 'Скрыть позиции' : 'Показать позиции'}
                        </button>
                      )}
                      {expanded && (
                        <ul className="mt-2 space-y-1 text-xs text-gray-600">
                          {sale.items.map((item) => (
                            <li key={item.id}>
                              {item.title}: {formatQty(item.free_quantity, item.unit)} ·{' '}
                              {formatMoney(item.price_per_unit, item.unit)} · мин. {formatQty(item.min_quantity, item.unit)} ·{' '}
                              {item.site_name}
                            </li>
                          ))}
                        </ul>
                      )}
                    </td>
                    <td className="whitespace-nowrap p-4 text-gray-600">
                      <div>{quantityCell(sale)}</div>
                      {reservedHint(sale) && (
                        <div className="text-xs text-amber-700">{reservedHint(sale)}</div>
                      )}
                    </td>
                    <td className="whitespace-nowrap p-4 text-gray-600">
                      {first ? formatMoney(first.price_per_unit, first.unit) : '—'}
                    </td>
                    <td className="whitespace-nowrap p-4 text-gray-600">
                      {first ? formatQty(first.min_quantity, first.unit) : '—'}
                    </td>
                    <td className="p-4 text-gray-600">{first?.site_name ?? '—'}</td>
                    <td className="p-4">
                      <span
                        className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${statusTone[sale.status]}`}
                      >
                        {SALE_STATUS_LABELS[sale.status]}
                      </span>
                    </td>
                    <td className="whitespace-nowrap p-4 text-gray-600">{formatSaleDeadline(sale)}</td>
                    <td className="p-4" onClick={(event) => event.stopPropagation()}>
                      {cancelAction !== 'hidden' ? (
                        <div className="flex min-w-[11rem] flex-col gap-1">
                          <button
                            type="button"
                            className={secondary}
                            disabled={unpublishLocked}
                            title={unpublishLocked ? lockedHint : undefined}
                            onClick={(event) => {
                              event.stopPropagation();
                              openCancelDialog(sale);
                            }}
                          >
                            Снять с публикации
                          </button>
                          {unpublishLocked && (
                            <span className="text-xs text-red-600">{lockedHint}</span>
                          )}
                        </div>
                      ) : (
                        <span className="text-gray-400">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
        </tbody>
      </table>
    </div>
  );
}
