import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ApiError } from '../api/client';
import { createLot, getFreeWarehouseItems } from '../api/sales';
import type { CreateLotSaver, FreeItemsLoader } from '../api/sales';
import { useAuth } from '../auth/AuthContext';
import { redirectToKeycloak } from '../auth/keycloak';
import { saveReturnPath } from '../auth/returnPath';
import { menuRoleFromAuth } from '../config/nav';
import { useSitesContext } from '../context/SitesContext';
import type { SitesContextValue } from '../context/SitesContext';
import { UNIT_LABELS } from '../data/mockWarehouse';
import type { WarehouseItem } from '../data/mockWarehouse';
import {
  LOT_ERROR,
  buildCreateLotBody,
  emptyLotDraft,
  isLotDraftDirty,
  linesFromItems,
  lotConflictMessage,
  lotErrorBanner,
  lotFieldErrors,
  validateLotDraft,
  type LotDraft,
  type LotFieldErrors,
} from '../sales/lotDraft';

const primary =
  'inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-green-600 px-4 text-sm font-semibold text-white hover:bg-green-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-600 disabled:cursor-not-allowed disabled:bg-green-300';
const secondary =
  'inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-gray-300 bg-white px-4 text-sm font-semibold text-gray-900 hover:bg-gray-50 disabled:cursor-not-allowed disabled:border-gray-200 disabled:bg-gray-50 disabled:text-gray-400';
const card = 'rounded-2xl border border-gray-200 bg-white p-5 md:p-6';
const controlClass = (invalid: boolean) =>
  `mt-1 h-11 w-full rounded-xl border bg-white px-[15px] text-sm text-gray-900 outline-none disabled:bg-gray-50 disabled:text-gray-400 ${
    invalid ? 'border-red-400' : 'border-gray-200 focus:border-green-500'
  }`;

type LoadState =
  | { status: 'loading' | 'error' | 'forbidden' | 'unauthorized' | 'empty' }
  | { status: 'ready'; items: WarehouseItem[] };

function preselectedIds(state: unknown): string[] {
  if (!state || typeof state !== 'object' || !('selectedItemIds' in state)) return [];
  const value = state.selectedItemIds;
  if (!Array.isArray(value)) return [];
  return value.filter((id): id is string => typeof id === 'string' && id.length > 0);
}

function formatQty(value: number, unit: WarehouseItem['unit']): string {
  return `${value.toLocaleString('ru-RU', { maximumFractionDigits: 2 })} ${UNIT_LABELS[unit]}`;
}

function siteSummary(lines: LotDraft['lines']): string {
  const names = [...new Set(lines.map((line) => line.site_name).filter(Boolean))];
  if (names.length === 0) return '—';
  if (names.length === 1) return names[0];
  return `${names[0]} + ещё ${names.length - 1}`;
}

function receivingSummary(draft: LotDraft): string {
  const parts = [
    draft.pickup_available ? 'Самовывоз' : null,
    draft.delivery_available ? 'Доставка продавца' : null,
  ].filter(Boolean);
  return parts.length ? parts.join(', ') : '—';
}

export function SalesNewPage({
  loadFreeItems = getFreeWarehouseItems,
  saveLot = createLot,
}: {
  loadFreeItems?: FreeItemsLoader;
  saveLot?: CreateLotSaver;
} = {}) {
  const { status, me } = useAuth();
  const { organizationId, beforeContextChangeRef } = useSitesContext();

  useEffect(() => {
    if (status === 'anonymous') {
      saveReturnPath('/sales/new');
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

  if (me?.user?.blocked_at) {
    return (
      <div role="alert" className="p-6">
        <h2 className="text-xl font-semibold">Доступ заблокирован</h2>
        <p className="mt-2">{me.user.blocked_reason || 'Доступ к платформе ограничен'}</p>
      </div>
    );
  }

  if (!me?.user || menuRoleFromAuth(me.user) !== 'user') {
    return (
      <p role="alert" className="p-6">
        Нет доступа
      </p>
    );
  }

  return (
    <LotForm
      key={`${me.user.id}:${organizationId ?? 'personal'}`}
      userId={me.user.id}
      organizationId={organizationId}
      beforeContextChangeRef={beforeContextChangeRef}
      loadFreeItems={loadFreeItems}
      saveLot={saveLot}
    />
  );
}

function LotForm({
  userId,
  organizationId,
  beforeContextChangeRef,
  loadFreeItems,
  saveLot,
}: {
  userId: string;
  organizationId: string | null;
  beforeContextChangeRef?: SitesContextValue['beforeContextChangeRef'];
  loadFreeItems: FreeItemsLoader;
  saveLot: CreateLotSaver;
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const initialIds = useMemo(() => preselectedIds(location.state), [location.state]);
  const [attempt, setAttempt] = useState(0);
  const [load, setLoad] = useState<LoadState>({ status: 'loading' });
  const [draft, setDraft] = useState<LotDraft>(() => emptyLotDraft(initialIds));
  const [errors, setErrors] = useState<LotFieldErrors>({});
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const savingRef = useRef(false);
  const saveControllerRef = useRef<AbortController | null>(null);
  const dirty = isLotDraftDirty(draft);

  useEffect(() => () => {
    saveControllerRef.current?.abort();
  }, []);

  useEffect(() => {
    if (!beforeContextChangeRef) return;
    beforeContextChangeRef.current = () =>
      !savingRef.current && (!dirty || window.confirm('Данные формы будут потеряны'));
    return () => {
      beforeContextChangeRef.current = null;
    };
  }, [beforeContextChangeRef, dirty]);

  useEffect(() => {
    const controller = new AbortController();
    void loadFreeItems({ userId, organizationId }, controller.signal)
      .then((items) => {
        if (controller.signal.aborted) return;
        if (items.length === 0) {
          setLoad({ status: 'empty' });
          return;
        }
        setLoad({ status: 'ready', items });
        setDraft((current) => {
          const allowed = new Set(items.map((item) => item.id));
          const selectedIds = current.selectedIds.filter((id) => allowed.has(id));
          return {
            ...current,
            branch: 'lot',
            selectedIds,
            lines: linesFromItems(items, selectedIds, current.lines),
          };
        });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted || (error instanceof DOMException && error.name === 'AbortError')) return;
        if (error instanceof ApiError && error.status === 401) {
          saveReturnPath('/sales/new');
          redirectToKeycloak('login');
          setLoad({ status: 'unauthorized' });
          return;
        }
        setLoad({ status: error instanceof ApiError && error.status === 403 ? 'forbidden' : 'error' });
      });
    return () => controller.abort();
  }, [userId, organizationId, loadFreeItems, attempt]);

  const availableIds = useMemo(
    () => new Set(load.status === 'ready' ? load.items.map((item) => item.id) : []),
    [load],
  );

  const patchDraft = (partial: Partial<LotDraft>) => {
    setDraft((current) => ({ ...current, ...partial }));
    setSubmitError('');
  };

  const toggleItem = (id: string) => {
    if (load.status !== 'ready') return;
    setDraft((current) => {
      const selectedIds = current.selectedIds.includes(id)
        ? current.selectedIds.filter((value) => value !== id)
        : [...current.selectedIds, id];
      return {
        ...current,
        selectedIds,
        lines: linesFromItems(load.items, selectedIds, current.lines),
      };
    });
    setErrors((current) => ({ ...current, items: undefined, lines: undefined }));
    setSubmitError('');
  };

  const patchLine = (id: string, partial: Partial<LotDraft['lines'][number]>) => {
    setDraft((current) => ({
      ...current,
      lines: current.lines.map((line) => (line.warehouse_item_id === id ? { ...line, ...partial } : line)),
    }));
    setErrors((current) => {
      if (!current.lines?.[id]) return current;
      const nextLines = { ...current.lines };
      const row = { ...nextLines[id] };
      if ('price_per_unit' in partial) delete row.price_per_unit;
      if ('min_quantity' in partial) delete row.min_quantity;
      if (!row.price_per_unit && !row.min_quantity) delete nextLines[id];
      else nextLines[id] = row;
      return { ...current, lines: nextLines };
    });
    setSubmitError('');
  };

  const onPublish = (event: FormEvent) => {
    event.preventDefault();
    if (savingRef.current || availableIds.size === 0) return;
    const next = validateLotDraft({ ...draft, branch: 'lot' }, availableIds);
    setErrors(next);
    if (Object.keys(next).length) return;

    let body;
    try {
      body = buildCreateLotBody({ ...draft, branch: 'lot' });
    } catch {
      setSubmitError(LOT_ERROR.noDates);
      return;
    }

    savingRef.current = true;
    setSaving(true);
    setSubmitError('');
    const controller = new AbortController();
    saveControllerRef.current = controller;
    void saveLot({ userId, organizationId }, body, controller.signal)
      .then(() => {
        if (controller.signal.aborted) return;
        navigate('/sales', { state: { message: 'Лот опубликован' } });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        savingRef.current = false;
        saveControllerRef.current = null;
        setSaving(false);
        if (error instanceof ApiError && error.status === 401) {
          saveReturnPath('/sales/new');
          redirectToKeycloak('login');
          return;
        }
        if (error instanceof ApiError && error.status === 403) {
          setSubmitError('Нет доступа');
          return;
        }
        if (error instanceof ApiError && error.status === 409) {
          setSubmitError(lotConflictMessage(error.message));
          return;
        }
        if (error instanceof ApiError && error.status === 400) {
          const mapped = lotFieldErrors(error.body, draft.lines.map((line) => line.warehouse_item_id));
          setErrors(mapped.fields);
          setSubmitError(lotErrorBanner(error.message, mapped));
          return;
        }
        setSubmitError('Не удалось опубликовать лот. Повторите попытку.');
      });
  };

  if (load.status === 'forbidden') return <p role="alert" className="p-6">Нет доступа</p>;
  if (load.status === 'unauthorized') return <p role="status" className="p-6">Переход ко входу…</p>;

  return (
    <section className="min-h-full bg-[#F2F2F7] px-4 py-4 md:px-6 md:py-5" aria-label="Создание продажи">
      <div className="mx-auto w-full max-w-6xl">
        <Link
          to="/sales"
          className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-green-700 hover:text-green-800"
        >
          <span aria-hidden>←</span> К списку продаж
        </Link>
        <h2 className="mt-2 text-2xl font-bold text-gray-900">Создание продажи</h2>

        {load.status === 'loading' && <p role="status" className="mt-5 text-sm text-gray-500">Загрузка…</p>}
        {load.status === 'error' && (
          <div role="alert" className={`${card} mt-5 text-center`}>
            <p className="font-semibold text-gray-900">Не удалось загрузить свободные позиции</p>
            <button
              type="button"
              onClick={() => {
                setLoad({ status: 'loading' });
                setAttempt((value) => value + 1);
              }}
              className={`${secondary} mt-4 max-w-xs`}
            >
              Повторить
            </button>
          </div>
        )}
        {load.status === 'empty' && (
          <div role="status" className={`${card} mt-5 text-center`}>
            <p className="font-semibold text-gray-900">Нет свободных позиций</p>
            <p className="mt-2 text-sm text-gray-500">Добавьте материал на склад или снимите активную продажу.</p>
            <Link to="/warehouse" className={`${primary} mt-4 max-w-xs`}>
              На склад
            </Link>
          </div>
        )}

        {load.status === 'ready' && (
          <form onSubmit={onPublish} noValidate className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start">
            <div className="space-y-5">
              <section className={card} aria-labelledby="sale-kind">
                <h3 id="sale-kind" className="text-base font-semibold text-gray-900">1. Вид продажи</h3>
                <div className="mt-4 grid gap-3 md:grid-cols-2">
                  <div className="rounded-xl border-2 border-green-600 bg-green-50/60 p-4">
                    <p className="font-semibold text-gray-900">Лот</p>
                    <p className="mt-1 text-sm text-green-800">Выбрано</p>
                    <p className="mt-2 text-sm text-gray-600">Бессрочная продажа, поля срока скрыты</p>
                  </div>
                  <div
                    className="rounded-xl border border-gray-200 bg-gray-50 p-4 opacity-70"
                    title="Недоступна на этом этапе"
                    aria-disabled="true"
                  >
                    <p className="font-semibold text-gray-700">Заявка на вывоз</p>
                    <p className="mt-1 text-sm text-gray-500">Недоступна на этом этапе</p>
                    <p className="mt-2 text-sm text-gray-500">Поля срока появятся в отдельной задаче</p>
                  </div>
                </div>
              </section>

              <section className={card} aria-labelledby="sale-items">
                <h3 id="sale-items" className="text-base font-semibold text-gray-900">2. Свободные позиции со склада</h3>
                <ul className="mt-4 divide-y divide-gray-100 rounded-xl border border-gray-200">
                  {load.items.map((item) => {
                    const checked = draft.selectedIds.includes(item.id);
                    return (
                      <li key={item.id}>
                        <label className="flex cursor-pointer items-start gap-3 p-4 hover:bg-green-50/40">
                          <input
                            type="checkbox"
                            className="mt-1 size-4 rounded border-gray-300 text-green-600 focus:ring-green-600"
                            checked={checked}
                            onChange={() => toggleItem(item.id)}
                          />
                          <span className="min-w-0 flex-1">
                            <span className="block font-semibold text-gray-900">{item.title}</span>
                            <span className="mt-1 block text-sm text-gray-500">
                              {item.site_name} · остаток {formatQty(item.quantity, item.unit)}
                            </span>
                          </span>
                          <span className="inline-flex rounded-full bg-green-50 px-3 py-1 text-xs font-semibold text-green-800">
                            Свободна
                          </span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
                {errors.items && <p className="mt-2 text-sm text-red-600">{errors.items}</p>}
                <p className="mt-3 text-sm text-gray-500">
                  Площадка берётся из позиции склада автоматически и в мастере не выбирается.
                </p>
              </section>

              <section className={card} aria-labelledby="sale-prices">
                <h3 id="sale-prices" className="text-base font-semibold text-gray-900">3. Цена и минимальная партия</h3>
                {draft.lines.length === 0 ? (
                  <p className="mt-3 text-sm text-gray-500">Выберите позиции выше — появятся поля цены и партии.</p>
                ) : (
                  <ul className="mt-4 space-y-4">
                    {draft.lines.map((line) => {
                      const lineError = errors.lines?.[line.warehouse_item_id];
                      return (
                        <li key={line.warehouse_item_id} className="rounded-xl border border-gray-100 p-4">
                          <p className="font-semibold text-gray-900">{line.title}</p>
                          <p className="mt-1 text-sm text-gray-500">
                            Количество к продаже: {formatQty(line.quantity, line.unit)}
                          </p>
                          <div className="mt-4 grid gap-4 md:grid-cols-2">
                            <label className="block text-sm font-medium text-gray-700">
                              Цена за единицу, ₽
                              <input
                                inputMode="decimal"
                                value={line.price_per_unit}
                                onChange={(event) =>
                                  patchLine(line.warehouse_item_id, { price_per_unit: event.target.value })
                                }
                                aria-invalid={Boolean(lineError?.price_per_unit)}
                                className={controlClass(Boolean(lineError?.price_per_unit))}
                              />
                              {lineError?.price_per_unit && (
                                <span className="mt-1 block text-sm text-red-600">{lineError.price_per_unit}</span>
                              )}
                            </label>
                            <label className="block text-sm font-medium text-gray-700">
                              Мин. партия
                              <input
                                inputMode="decimal"
                                value={line.min_quantity}
                                onChange={(event) =>
                                  patchLine(line.warehouse_item_id, { min_quantity: event.target.value })
                                }
                                aria-invalid={Boolean(lineError?.min_quantity)}
                                className={controlClass(Boolean(lineError?.min_quantity))}
                              />
                              {lineError?.min_quantity && (
                                <span className="mt-1 block text-sm text-red-600">{lineError.min_quantity}</span>
                              )}
                            </label>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
                {draft.lines.length > 0 && (
                  <p className="mt-3 text-sm text-gray-500">
                    Остаток к продаже:{' '}
                    {draft.lines.map((line) => formatQty(line.quantity, line.unit)).join(' · ')} (только чтение)
                  </p>
                )}
              </section>

              <section className={card} aria-labelledby="sale-receiving">
                <h3 id="sale-receiving" className="text-base font-semibold text-gray-900">4. Способы получения</h3>
                <div className="mt-4 space-y-3">
                  <label className="flex min-h-11 items-center gap-3 text-sm text-gray-900">
                    <input
                      type="checkbox"
                      className="size-4 rounded border-gray-300 text-green-600 focus:ring-green-600"
                      checked={draft.pickup_available}
                      onChange={(event) => {
                        patchDraft({ pickup_available: event.target.checked });
                        setErrors((current) => ({ ...current, pickup: undefined }));
                      }}
                    />
                    Самовывоз
                  </label>
                  <label className="flex min-h-11 items-center gap-3 text-sm text-gray-900">
                    <input
                      type="checkbox"
                      className="size-4 rounded border-gray-300 text-green-600 focus:ring-green-600"
                      checked={draft.delivery_available}
                      onChange={(event) => {
                        patchDraft({ delivery_available: event.target.checked });
                        setErrors((current) => ({ ...current, pickup: undefined }));
                      }}
                    />
                    Доставка продавца
                  </label>
                </div>
                {errors.pickup ? (
                  <p className="mt-2 text-sm text-red-600">{errors.pickup}</p>
                ) : (
                  <p className="mt-3 text-sm text-gray-500">Выберите хотя бы один способ получения</p>
                )}
              </section>

              {submitError && (
                <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
                  {submitError}
                </p>
              )}
            </div>

            <aside className={`${card} lg:sticky lg:top-4`}>
              <h3 className="text-base font-semibold text-gray-900">Сводка</h3>
              <dl className="mt-4 space-y-3 text-sm">
                <div className="flex justify-between gap-3">
                  <dt className="text-gray-500">Вид</dt>
                  <dd className="font-semibold text-gray-900">Лот</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-gray-500">Позиций</dt>
                  <dd className="font-semibold text-gray-900">{draft.selectedIds.length}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-gray-500">Площадка</dt>
                  <dd className="text-right font-semibold text-gray-900">{siteSummary(draft.lines)}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-gray-500">Срок</dt>
                  <dd className="font-semibold text-gray-900">Бессрочно (—)</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-gray-500">Получение</dt>
                  <dd className="text-right font-semibold text-gray-900">{receivingSummary(draft)}</dd>
                </div>
              </dl>
              <div className="mt-6 space-y-3">
                <button type="submit" className={primary} disabled={saving || availableIds.size === 0}>
                  {saving ? 'Публикация…' : 'Опубликовать лот'}
                </button>
                <Link to="/sales" className={secondary}>
                  Отмена
                </Link>
              </div>
            </aside>
          </form>
        )}
      </div>
    </section>
  );
}
