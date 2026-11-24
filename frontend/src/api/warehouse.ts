import { ApiError, apiFetch } from './client.ts';
import { getSites } from './sites.ts';
import type { WarehouseContext, WarehouseItem, WarehouseSnapshot, WarehouseUnit } from '../data/mockWarehouse.ts';
import { buildCreateRequest, photoProblem, type ItemCondition, type ItemDraft, type ItemFieldErrors } from '../warehouse/itemDraft.ts';

export interface WarehouseDeleteTarget {
  id: string;
  title: string;
  can_delete: boolean;
  has_active_sell: boolean;
  has_active_deals: boolean;
}

export interface WarehouseItemPhoto {
  id?: string;
  url: string;
  sort_order: number;
}

export interface WarehouseItemDetail extends WarehouseDeleteTarget {
  owner_user_id: string | null;
  owner_org_id: string | null;
  created_by: string | null;
  category_id: number;
  category_name: string;
  site_id: string;
  site_name: string;
  site_is_active: boolean;
  description: string | null;
  condition: ItemCondition;
  quantity: number;
  unit: WarehouseUnit;
  length_cm: number;
  width_cm: number;
  height_cm: number;
  weight_per_unit_kg: number;
  volume_per_unit_m3: number;
  storage_conditions: string | null;
  loading_required: boolean;
  unloading_required: boolean;
  photos: WarehouseItemPhoto[];
  deleted_at: string | null;
  created_at: string | null;
  updated_at: string | null;
  ui_status: string | null;
  ui_status_label: string;
  can_edit: boolean;
}

export interface WarehouseItemUpdateRequest {
  category_id?: number;
  title?: string;
  description?: string | null;
  condition?: ItemCondition;
  quantity?: number;
  unit?: WarehouseUnit;
  length_cm?: number;
  width_cm?: number;
  height_cm?: number;
  weight_per_unit_kg?: number;
  volume_per_unit_m3?: number;
  site_id?: string;
  storage_conditions?: string | null;
  loading_required?: boolean;
  unloading_required?: boolean;
  photos?: { url: string; sort_order: number }[];
}

export const ACTIVE_SELL = 'Сначала снимите лот или заявку на вывоз';
export const ACTIVE_DEALS = 'Нельзя удалить: по позиции есть активные сделки';
export const EDIT_ACTIVE_DEALS = 'Нельзя изменить: по позиции есть активные сделки';

export function deleteRestriction(item: WarehouseDeleteTarget): string | null {
  if (item.has_active_deals) return ACTIVE_DEALS;
  if (item.has_active_sell) return ACTIVE_SELL;
  return item.can_delete === true ? null : 'Удаление позиции недоступно';
}

export function editRestriction(item: Pick<WarehouseItemDetail, 'can_edit' | 'has_active_deals'>): string | null {
  if (item.has_active_deals) return EDIT_ACTIVE_DEALS;
  return item.can_edit === true ? null : 'Редактирование позиции недоступно';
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

const CONDITIONS: Record<string, ItemCondition> = {
  new: 'new', NEW: 'new',
  used: 'used', USED: 'used',
  remains: 'remains', REMAINS: 'remains',
};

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

function optionalText(value: unknown): string | null {
  if (value == null) return null;
  if (typeof value !== 'string') throw new Error(INVALID);
  return value;
}

function optionalId(value: unknown): string | null {
  if (value == null) return null;
  if (typeof value !== 'string' || !value) throw new Error(INVALID);
  return value;
}

function finiteNumber(value: unknown): number {
  const num = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  if (typeof num !== 'number' || !Number.isFinite(num)) throw new Error(INVALID);
  return num;
}

function integerNumber(value: unknown): number {
  const num = finiteNumber(value);
  if (!Number.isInteger(num)) throw new Error(INVALID);
  return num;
}

function parsePhotos(value: unknown): WarehouseItemPhoto[] {
  if (value == null) return [];
  if (!Array.isArray(value)) throw new Error(INVALID);
  return value
    .map((entry, index) => {
      if (!entry || typeof entry !== 'object') throw new Error(INVALID);
      const row = entry as Record<string, unknown>;
      const url = text(row.url);
      const sortOrder = row.sort_order == null ? index : integerNumber(row.sort_order);
      return {
        id: typeof row.id === 'string' && row.id ? row.id : undefined,
        url,
        sort_order: sortOrder,
      };
    })
    .sort((a, b) => a.sort_order - b.sort_order);
}

export function warehouseItemDetail(value: unknown): WarehouseItemDetail {
  if (!value || typeof value !== 'object') throw new Error(INVALID);
  const row = value as Record<string, unknown>;
  const unit = UNITS[String(row.unit)];
  const condition = CONDITIONS[String(row.condition)];
  if (!unit || !condition) throw new Error(INVALID);
  // В WarehouseItemResponseDto на бэкенде поле siteId размечено @JsonProperty("side_id") — поддерживаем оба ключа.
  const rawSiteId = row.site_id ?? row.side_id;
  const hasActiveDeals = row.has_active_deals === true;
  const hasActiveSell = row.has_active_sell === true;
  const canEdit = typeof row.can_edit === 'boolean' ? row.can_edit : !hasActiveDeals;
  const canDelete = typeof row.can_delete === 'boolean' ? row.can_delete : (!hasActiveDeals && !hasActiveSell);
  return {
    id: text(row.id),
    owner_user_id: optionalId(row.owner_user_id),
    owner_org_id: optionalId(row.owner_org_id),
    created_by: optionalId(row.created_by),
    category_id: integerNumber(row.category_id),
    category_name: text(row.category_name),
    site_id: text(rawSiteId),
    site_name: text(row.site_name),
    site_is_active: row.site_is_active !== false,
    title: text(row.title),
    description: optionalText(row.description),
    condition,
    quantity: finiteNumber(row.quantity),
    unit,
    length_cm: integerNumber(row.length_cm),
    width_cm: integerNumber(row.width_cm),
    height_cm: integerNumber(row.height_cm),
    weight_per_unit_kg: finiteNumber(row.weight_per_unit_kg),
    volume_per_unit_m3: finiteNumber(row.volume_per_unit_m3),
    storage_conditions: optionalText(row.storage_conditions),
    loading_required: row.loading_required === true,
    unloading_required: row.unloading_required === true,
    photos: parsePhotos(row.photos),
    deleted_at: optionalText(row.deleted_at),
    created_at: optionalText(row.created_at),
    updated_at: optionalText(row.updated_at),
    ui_status: optionalText(row.ui_status),
    ui_status_label: text(row.ui_status_label),
    has_active_sell: hasActiveSell,
    has_active_deals: hasActiveDeals,
    can_edit: canEdit,
    can_delete: canDelete,
  };
}

export function getWarehouseItem(id: string, organizationId: string | null, signal?: AbortSignal): Promise<WarehouseItemDetail> {
  return apiFetch<unknown>(`/warehouse/items/${encodeURIComponent(id)}`, {
    headers: contextHeaders(organizationId),
    signal,
  }).then(warehouseItemDetail);
}

export async function uploadWarehousePhoto(file: File, organizationId: string | null, signal?: AbortSignal): Promise<string> {
  const form = new FormData();
  form.append('file', file);
  const response = await apiFetch<unknown>('/warehouse/photos', {
    method: 'POST',
    headers: contextHeaders(organizationId),
    body: form,
    signal,
  });
  if (!response || typeof response !== 'object' || !('url' in response) || typeof response.url !== 'string' || !response.url.trim()) {
    throw new Error('Некорректный ответ загрузки фото');
  }
  return response.url;
}

export function updateWarehouseItem(
  id: string,
  body: WarehouseItemUpdateRequest,
  organizationId: string | null,
  signal?: AbortSignal,
): Promise<WarehouseItemDetail> {
  return apiFetch<unknown>(`/warehouse/items/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: contextHeaders(organizationId),
    body: JSON.stringify(body),
    signal,
  }).then(warehouseItemDetail);
}

export function warehouseFieldErrors(body: unknown, fallbackMessage?: string): ItemFieldErrors {
  const errors: ItemFieldErrors = {};
  if (body && typeof body === 'object' && 'fields' in body && body.fields && typeof body.fields === 'object') {
    const fields = body.fields as Record<string, unknown>;
    const pick = (...keys: string[]) => {
      for (const key of keys) {
        if (typeof fields[key] === 'string' && fields[key].trim()) return fields[key];
      }
      return undefined;
    };
    errors.title = pick('title');
    errors.categoryId = pick('category_id', 'categoryId');
    errors.condition = pick('condition');
    errors.quantity = pick('quantity');
    errors.unit = pick('unit');
    errors.dimensions = pick('length_cm', 'lengthCm', 'width_cm', 'widthCm', 'height_cm', 'heightCm');
    errors.totalWeightKg = pick('weight_per_unit_kg', 'weightPerUnitKg');
    errors.volumeM3 = pick('volume_per_unit_m3', 'volumePerUnitM3');
    errors.siteId = pick('site_id', 'siteId');
    errors.photos = pick('photos', 'photos[0].url', 'photos[0].sort_order');
    Object.keys(errors).forEach((key) => {
      const k = key as keyof ItemFieldErrors;
      if (!errors[k]) delete errors[k];
    });
    if (Object.keys(errors).length > 0) return errors;
  }
  const message =
    body && typeof body === 'object' && 'message' in body && typeof body.message === 'string'
      ? body.message
      : fallbackMessage ?? '';
  if (!message) return errors;
  const lower = message.toLowerCase();
  if (lower.includes('фото') || lower.includes('файл')) {
    errors.photos = message;
  } else if (lower.includes('площадк')) {
    errors.siteId = message;
  } else if (lower.includes('категор')) {
    errors.categoryId = message;
  }
  return errors;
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
