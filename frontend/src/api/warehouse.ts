import { ApiError, apiFetch } from './client.ts';
import { getSites } from './sites.ts';
import type { WarehouseContext, WarehouseItem, WarehouseSnapshot, WarehouseUnit } from '../data/mockWarehouse.ts';
import { buildCreateRequest, photoProblem, type ItemDraft } from '../warehouse/itemDraft.ts';

export interface WarehouseDeleteTarget {
  id: string;
  title: string;
  can_delete: boolean;
  has_active_sell: boolean;
  has_active_deals: boolean;
}
export const ACTIVE_SELL = 'Сначала снимите лот или заявку на вывоз';
export const ACTIVE_DEALS = 'Нельзя удалить: по позиции есть активные сделки';
export function deleteRestriction(item: WarehouseDeleteTarget): string | null {
  if (item.has_active_deals) return ACTIVE_DEALS;
  if (item.has_active_sell) return ACTIVE_SELL;
  return item.can_delete === true ? null : 'Удаление позиции недоступно';
}
function contextHeaders(organizationId: string | null): HeadersInit {
  return organizationId ? { 'X-Organization-Id': organizationId } : {};
}

export async function createWarehouseItem(
  draft: ItemDraft, files: readonly File[], organizationId: string | null, signal: AbortSignal,
): Promise<void> {
  const invalidPhotos = photoProblem(files);
  if (invalidPhotos) throw new ApiError(400, { fields: { photos: invalidPhotos } });

  const headers = contextHeaders(organizationId);
  const urls: string[] = [];
  for (const file of files) {
    signal.throwIfAborted();
    const body = new FormData();
    body.append('file', file);
    const result = await apiFetch<{ url: string }>('/warehouse/photos', { method: 'POST', headers, body, signal })
      .catch((error: unknown) => {
        if (error instanceof ApiError && error.status === 400) {
          throw new ApiError(400, { fields: { photos: error.message } });
        }
        throw error;
      });
    urls.push(text(result?.url));
  }

  signal.throwIfAborted();
  await apiFetch('/warehouse/items', {
    method: 'POST', headers, signal, body: JSON.stringify(buildCreateRequest(draft, urls)),
  });
}
export function getWarehouseDeleteTarget(id: string, organizationId: string | null, signal: AbortSignal) {
  return apiFetch<WarehouseDeleteTarget>(`/warehouse/items/${encodeURIComponent(id)}`, { headers: contextHeaders(organizationId), signal });
}
export function deleteWarehouseItem(id: string, organizationId: string | null, signal?: AbortSignal) {
  return apiFetch<{ id: string; deleted_at: string }>(`/warehouse/items/${encodeURIComponent(id)}`, {
    method: 'DELETE', headers: contextHeaders(organizationId), signal,
  });
}

const UNITS: Record<string, WarehouseUnit> = {
  kg: 'kg', KG: 'kg',
  t: 't', T: 't',
  m2: 'm2', M2: 'm2',
  m3: 'm3', M3: 'm3',
  pcs: 'pcs', PCS: 'pcs',
  bag: 'bag', BAG: 'bag',
  pallet: 'pallet', PALLET: 'pallet',
  l: 'l', L: 'l',
};

const INVALID = 'Некорректный ответ склада';

function text(value: unknown): string {
  if (typeof value !== 'string' || !value.trim()) throw new Error(INVALID);
  return value;
}

function optionalId(value: unknown): string | null {
  if (value == null) return null;
  if (typeof value !== 'string' || !value) throw new Error(INVALID);
  return value;
}

function item(value: unknown): WarehouseItem | null {
  if (!value || typeof value !== 'object') throw new Error(INVALID);
  const row = value as Record<string, unknown>;
  if (row.deleted_at != null) return null;
  const unit = UNITS[String(row.unit)];
  if (!unit) throw new Error(INVALID);
  if (typeof row.quantity !== 'number' || !Number.isFinite(row.quantity)) throw new Error(INVALID);
  if (![row.length_cm, row.width_cm, row.height_cm].every((size) => typeof size === 'number' && Number.isInteger(size))) {
    throw new Error(INVALID);
  }
  return {
    id: text(row.id),
    title: text(row.title),
    category_name: text(row.category_name),
    quantity: row.quantity,
    unit,
    length_cm: row.length_cm as number,
    width_cm: row.width_cm as number,
    height_cm: row.height_cm as number,
    site_name: text(row.site_name),
    ui_status_label: text(row.ui_status_label),
    owner_user_id: optionalId(row.owner_user_id),
    owner_org_id: optionalId(row.owner_org_id),
  };
}

// Статус берётся из ui_status_label. Продажи на клиенте не считаются.
export function warehouseItems(value: unknown): WarehouseSnapshot {
  const rows = Array.isArray(value)
    ? value
    : value && typeof value === 'object' && 'items' in value && Array.isArray(value.items)
      ? value.items
      : null;
  if (!rows) throw new Error(INVALID);
  const items = rows.flatMap((row) => {
    const parsed = item(row);
    return parsed ? [parsed] : [];
  });
  // Поле есть только в обёртке. Голый массив его не содержит: пустой список ещё не значит, что площадки есть.
  const declared = !Array.isArray(value) && value && typeof value === 'object' && 'has_active_sites' in value
    ? value.has_active_sites === true
    : null;
  return {
    has_active_sites: declared === null ? items.length > 0 : declared,
    items,
  };
}

export function declaresActiveSites(value: unknown): boolean {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value) && 'has_active_sites' in value);
}

// Площадки спрашиваем только у пустого склада и только если список их сам не назвал.
export function warehouseWithSites(itemsResponse: unknown, sites: { is_active: boolean }[]): WarehouseSnapshot {
  const snapshot = warehouseItems(itemsResponse);
  if (snapshot.items.length > 0 || declaresActiveSites(itemsResponse)) return snapshot;
  return { items: snapshot.items, has_active_sites: sites.some((site) => site.is_active) };
}

// Личный контекст без заголовка. Организация — только X-Organization-Id.
// Ошибка GET /sites не подменяется на «площадки есть»: она доходит до страницы.
export async function getWarehouseItems(context: WarehouseContext, signal: AbortSignal): Promise<WarehouseSnapshot> {
  const value = await apiFetch<unknown>('/warehouse/items', {
    signal,
    headers: contextHeaders(context.organizationId),
  });
  const snapshot = warehouseItems(value);
  if (snapshot.items.length > 0 || declaresActiveSites(value)) return snapshot;
  const sites = await getSites(context, signal);
  return warehouseWithSites(value, sites);
}
