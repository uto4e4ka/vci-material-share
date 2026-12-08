import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ApiError } from '../api/client';
import { getWarehouseItems } from '../api/warehouse';
import { useAuth } from '../auth/AuthContext';
import { redirectToKeycloak } from '../auth/keycloak';
import { saveReturnPath } from '../auth/returnPath';
import { menuRoleFromAuth } from '../config/nav';
import { useSitesContext } from '../context/SitesContext';
import { UNIT_LABELS } from '../data/mockWarehouse';
import type { WarehouseContext, WarehouseItem, WarehouseLoader, WarehouseSnapshot } from '../data/mockWarehouse';
import { isFreeWarehouseItem } from '../sales/lotDraft';

const primary = 'inline-flex min-h-11 items-center justify-center rounded-xl bg-green-600 px-4 text-sm font-semibold text-white hover:bg-green-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-600';
const secondary = 'inline-flex min-h-11 items-center justify-center rounded-xl border border-gray-300 bg-white px-4 text-sm font-semibold text-gray-900 hover:bg-gray-50 disabled:cursor-not-allowed disabled:border-gray-200 disabled:bg-gray-50 disabled:text-gray-400';
const columns = ['', 'Название', 'Категория', 'Количество/ед.', 'Габариты', 'Площадка', 'Статус'];
type Result =
  | { status: 'loading' | 'error' | 'forbidden' | 'unauthorized' }
  | { status: 'ready'; data: WarehouseSnapshot };

export function WarehousePage({ loadWarehouse = getWarehouseItems }: { loadWarehouse?: WarehouseLoader } = {}) {
  const { status, me } = useAuth();
  const { organizationId } = useSitesContext();
  useEffect(() => {
    if (status === 'anonymous') { saveReturnPath('/warehouse'); redirectToKeycloak('login'); }
  }, [status]);
  if (status === 'loading' || status === 'anonymous') return <p role="status" className="p-6">{status === 'loading' ? 'Загрузка…' : 'Переход ко входу…'}</p>;
  const blocked = me?.user;
  if (blocked?.blocked_at) return <div role="alert" className="p-6"><h2 className="text-xl font-semibold">Доступ заблокирован</h2><p className="mt-2">{blocked.blocked_reason || 'Доступ к платформе ограничен'}</p></div>;
  if (menuRoleFromAuth(me?.user) !== 'user' || !me?.user) return <p role="alert" className="p-6">Нет доступа</p>;
  return <WarehouseList key={`${me.user.id}:${organizationId ?? 'personal'}`} context={{ userId: me.user.id, organizationId }} loadWarehouse={loadWarehouse} />;
}

function createdMessage(state: unknown): boolean {
  return Boolean(state && typeof state === 'object' && 'message' in state && state.message === 'Позиция создана');
}

function WarehouseList({ context, loadWarehouse }: { context: WarehouseContext; loadWarehouse: WarehouseLoader }) {
  const navigate = useNavigate();
  const location = useLocation();
  const created = createdMessage(location.state);
  const [attempt, setAttempt] = useState(0);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [freeCount, setFreeCount] = useState<number | null>(null);

  useEffect(() => {
    if (!created) return;
    const timer = window.setTimeout(() => navigate('/warehouse', { replace: true, state: null }), 4000);
    return () => window.clearTimeout(timer);
  }, [created, navigate]);

  const createLotDisabled = freeCount === null || freeCount === 0;
  const createLotTitle = freeCount === 0 ? 'Нет свободных позиций' : undefined;

  const openLotWizard = () => {
    if (createLotDisabled) return;
    navigate('/sales/new', { state: { selectedItemIds: selectedIds } });
  };

  return <section className="min-h-full bg-[#F2F2F7] p-4 md:p-6" aria-label="Склад">
    <div className="flex flex-wrap items-center gap-3">
      <h2 className="mr-auto text-xl font-bold text-gray-900">Склад</h2>
      <button
        type="button"
        className={secondary}
        disabled={createLotDisabled}
        title={createLotTitle}
        aria-disabled={createLotDisabled}
        onClick={openLotWizard}
      >
        Создать лот
      </button>
      <Link to="/warehouse/new" className={primary}>Добавить позицию</Link>
    </div>
    {created && <p role="status" className="mt-4 rounded-xl bg-green-50 px-4 py-3 text-sm font-semibold text-green-800">Позиция создана</p>}
    <WarehouseContent
      key={attempt}
      context={context}
      loadWarehouse={loadWarehouse}
      selectedIds={selectedIds}
      onSelectedIdsChange={setSelectedIds}
      onFreeCountChange={setFreeCount}
      retry={() => setAttempt((value) => value + 1)}
      openItem={(id) => navigate(`/warehouse/${encodeURIComponent(id)}`)}
    />
  </section>;
}

function WarehouseContent({ context, loadWarehouse, selectedIds, onSelectedIdsChange, onFreeCountChange, retry, openItem }: {
  context: WarehouseContext;
  loadWarehouse: WarehouseLoader;
  selectedIds: string[];
  onSelectedIdsChange: (ids: string[]) => void;
  onFreeCountChange: (count: number | null) => void;
  retry: () => void;
  openItem: (id: string) => void;
}) {
  const [result, setResult] = useState<Result>({ status: 'loading' });
  const { userId, organizationId } = context;
  useEffect(() => {
    const controller = new AbortController();
    onFreeCountChange(null);
    void loadWarehouse({ userId, organizationId }, controller.signal).then((data) => {
      if (controller.signal.aborted) return;
      setResult({ status: 'ready', data });
      onFreeCountChange(data.items.filter(isFreeWarehouseItem).length);
    }).catch((error: unknown) => {
      if (controller.signal.aborted || (error instanceof DOMException && error.name === 'AbortError')) return;
      if (error instanceof ApiError && error.status === 401) {
        saveReturnPath('/warehouse');
        redirectToKeycloak('login');
        setResult({ status: 'unauthorized' });
        return;
      }
      onFreeCountChange(0);
      setResult({ status: error instanceof ApiError && error.status === 403 ? 'forbidden' : 'error' });
    });
    return () => controller.abort();
  }, [userId, organizationId, loadWarehouse, onFreeCountChange]);

  const freeItems = useMemo(
    () => (result.status === 'ready' ? result.data.items.filter(isFreeWarehouseItem) : []),
    [result],
  );

  useEffect(() => {
    if (result.status !== 'ready') return;
    const freeIds = new Set(freeItems.map((item) => item.id));
    const next = selectedIds.filter((id) => freeIds.has(id));
    if (next.length !== selectedIds.length) onSelectedIdsChange(next);
  }, [result, freeItems, selectedIds, onSelectedIdsChange]);

  if (result.status === 'forbidden') return <p role="alert" className="p-6">Нет доступа</p>;
  if (result.status === 'unauthorized') return <p role="status" className="p-6">Переход ко входу…</p>;
  if (result.status === 'error') return <div role="alert" className="mt-5 rounded-2xl border border-gray-200 bg-white p-8 text-center">
    <p className="font-semibold text-gray-900">Не удалось загрузить склад</p>
    <button type="button" onClick={retry} className={`${secondary} mt-4`}>Повторить</button>
  </div>;
  if (result.status === 'ready' && result.data.items.length === 0) return <div role="status" className="mt-5 rounded-2xl border border-gray-200 bg-white p-8 text-center">
    <p className="font-semibold text-gray-900">У вас пока нет позиций.</p>
    <p className="mt-2 text-sm text-gray-500">Добавьте материал и выберите площадку — так остатки появятся на складе.</p>
    <div className="mt-4 flex flex-wrap justify-center gap-3">
      <Link to="/warehouse/new" className={primary}>Добавить позицию</Link>
      {!result.data.has_active_sites && <Link to="/sites/new" className={secondary}>Создать площадку</Link>}
    </div>
  </div>;
  const items = result.status === 'ready' ? result.data.items : null;

  const toggle = (item: WarehouseItem) => {
    if (!isFreeWarehouseItem(item)) return;
    onSelectedIdsChange(
      selectedIds.includes(item.id)
        ? selectedIds.filter((id) => id !== item.id)
        : [...selectedIds, item.id],
    );
  };

  return <div className="mt-5 overflow-x-auto rounded-2xl border border-gray-200 bg-white" aria-busy={items === null}>
    {items === null && <p role="status" className="sr-only">Загрузка склада…</p>}
    {freeItems.length > 0 && (
      <p className="border-b border-gray-100 px-4 py-3 text-sm text-gray-500">
        Отметьте свободные позиции и нажмите «Создать лот». Выбрано: {selectedIds.length}
      </p>
    )}
    <table className="w-full min-w-[900px] text-left text-sm">
      <caption className="sr-only">Позиции склада активного контекста</caption>
      <thead className="border-b border-gray-200 text-gray-500"><tr>{columns.map((column) => <th key={column || 'select'} scope="col" className="p-4 font-semibold">{column}</th>)}</tr></thead>
      <tbody>{items === null ? Array.from({ length: 4 }, (_, row) => <tr key={row} aria-hidden="true">{columns.map((column) => <td key={column || 'select'} className="p-4"><span className="block h-5 animate-pulse rounded bg-gray-100 motion-reduce:animate-none" /></td>)}</tr>) : items.map((item) => {
        const free = isFreeWarehouseItem(item);
        const checked = selectedIds.includes(item.id);
        return (
          <tr
            key={item.id}
            onClick={() => openItem(item.id)}
            className="cursor-pointer border-b border-gray-100 last:border-0 hover:bg-green-50/50 focus-within:bg-green-50/50"
          >
            <td className="p-4" onClick={(event) => event.stopPropagation()}>
              {free ? (
                <input
                  type="checkbox"
                  className="size-4 rounded border-gray-300 text-green-600 focus:ring-green-600"
                  checked={checked}
                  aria-label={`Выбрать ${item.title}`}
                  onChange={() => toggle(item)}
                />
              ) : (
                <span className="inline-block size-4" aria-hidden />
              )}
            </td>
            <th scope="row" className="p-4 font-semibold text-gray-900">
              <Link
                to={`/warehouse/${encodeURIComponent(item.id)}`}
                onClick={(event) => event.stopPropagation()}
                className="inline-flex min-h-11 items-center rounded focus-visible:outline-2 focus-visible:outline-green-600"
              >
                {item.title}
              </Link>
            </th>
            <td className="p-4 text-gray-600">{item.category_name}</td>
            <td className="whitespace-nowrap p-4 text-gray-600">{item.quantity.toLocaleString('ru-RU', { maximumFractionDigits: 2 })} {UNIT_LABELS[item.unit]}</td>
            <td className="whitespace-nowrap p-4 text-gray-600">{item.length_cm} × {item.width_cm} × {item.height_cm} см</td>
            <td className="p-4 text-gray-600">{item.site_name}</td>
            <td className="p-4"><span className="inline-flex rounded-full bg-gray-100 px-3 py-1 text-xs font-semibold text-gray-700">{item.ui_status_label}</span></td>
          </tr>
        );
      })}</tbody>
    </table>
  </div>;
}
