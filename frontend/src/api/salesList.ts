import { apiFetch } from './client.ts';
import type { WarehouseUnit } from '../data/mockWarehouse.ts';
import type { Sale, SaleStatus, SaleType, SalesContext, SalesLoader, SalesQuery } from '../data/mockSales.ts';

const INVALID = 'Некорректный ответ списка продаж';

const STATUSES: Record<string, SaleStatus> = {
  active: 'active',
  fulfilled: 'fulfilled',
  expired: 'expired',
  cancelled: 'cancelled',
  blocked: 'blocked',
};

const SALE_TYPES: Record<string, SaleType> = {
  lot: 'lot',
  removal: 'removal',
};

const UNITS: Record<string, WarehouseUnit> = {
  kg: 'kg',
  t: 't',
  m2: 'm2',
  m3: 'm3',
  pcs: 'pcs',
  bag: 'bag',
  pallet: 'pallet',
  l: 'l',
};

function invalid(): never {
  throw new Error(INVALID);
}

function text(value: unknown): string {
  if (typeof value !== 'string' || !value.trim()) invalid();
  return value;
}

function optionalId(value: unknown): string | null {
  if (value == null) return null;
  if (typeof value !== 'string' || !value) invalid();
  return value;
}

function finiteNumber(value: unknown): number {
  const num = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  if (typeof num !== 'number' || !Number.isFinite(num)) invalid();
  return num;
}

function flag(value: unknown): boolean {
  if (typeof value !== 'boolean') invalid();
  return value;
}

function enumValue<T extends string>(table: Record<string, T>, value: unknown): T | undefined {
  if (typeof value !== 'string') return undefined;
  return table[value.trim().toLowerCase()];
}

function siteName(value: unknown): string {
  if (value == null) return '—';
  if (typeof value !== 'string') invalid();
  return value.trim() || '—';
}

// Вид считается по deadline_at. Пустой срок — лот. Если поля нет, sale_type уже выведен на сервере из этого же правила.
function saleShape(row: Record<string, unknown>): { sale_type: SaleType; deadline_at: string | null } {
  if ('deadline_at' in row) {
    const raw = row.deadline_at;
    if (raw == null || (typeof raw === 'string' && raw.trim() === '')) {
      return { sale_type: 'lot', deadline_at: null };
    }
    if (typeof raw !== 'string') invalid();
    return { sale_type: 'removal', deadline_at: raw };
  }
  const saleType = enumValue(SALE_TYPES, row.sale_type);
  if (saleType === 'removal') return { sale_type: 'removal', deadline_at: null };
  if (saleType === 'lot' || row.sale_type == null) return { sale_type: 'lot', deadline_at: null };
  invalid();
}

// Статус шапки — request_status. В текущем ответе то же значение лежит в status. «Истекла» — только вывоз.
function statusOf(row: Record<string, unknown>): SaleStatus {
  const status = enumValue(STATUSES, row.request_status ?? row.status);
  if (!status) invalid();
  return status;
}

export function isSaleOwner(row: Record<string, unknown>, context: SalesContext): boolean {
  const ownerUserId = optionalId(row.owner_user_id);
  const ownerOrgId = optionalId(row.owner_org_id);
  if (context.organizationId) {
    return ownerOrgId === context.organizationId && ownerUserId === null;
  }
  return ownerUserId === context.userId && ownerOrgId === null;
}

function saleItem(value: unknown): Sale['items'][number] {
  if (!value || typeof value !== 'object') invalid();
  const row = value as Record<string, unknown>;
  const unit = enumValue(UNITS, row.unit);
  if (!unit) invalid();
  return {
    id: text(row.id),
    warehouse_item_id: text(row.warehouse_item_id),
    title: text(row.title),
    quantity: finiteNumber(row.quantity),
    free_quantity: finiteNumber(row.free_quantity),
    unit,
    price_per_unit: finiteNumber(row.price_per_unit),
    min_quantity: finiteNumber(row.min_quantity),
    site_name: siteName(row.site_name),
  };
}

export function parseSale(value: unknown): Sale {
  if (!value || typeof value !== 'object') invalid();
  const row = value as Record<string, unknown>;
  if (!Array.isArray(row.items)) invalid();
  const shape = saleShape(row);
  return {
    id: text(row.id),
    sale_type: shape.sale_type,
    status: statusOf(row),
    deadline_at: shape.deadline_at,
    has_deals: flag(row.has_deals),
    has_active_deals: flag(row.has_active_deals),
    items: row.items.map(saleItem),
    created_at: text(row.created_at),
  };
}

// Чужие продажи отбрасываются. Порядок оставшихся строк — порядок ответа, без клиентской сортировки.
export function salesForContext(value: unknown, context: SalesContext): Sale[] {
  if (!Array.isArray(value)) invalid();
  const ids = new Set<string>();
  const sales: Sale[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== 'object') invalid();
    const row = entry as Record<string, unknown>;
    if (!isSaleOwner(row, context)) continue;
    const parsed = parseSale(entry);
    if (ids.has(parsed.id)) continue;
    ids.add(parsed.id);
    sales.push(parsed);
  }
  return sales;
}

function listQuery(query: SalesQuery): string {
  const params = new URLSearchParams({ kind: 'sell' });
  if (query.sale_type && query.sale_type !== 'all') params.set('sale_type', query.sale_type);
  if (query.status && query.status !== 'all') params.set('status', query.status);
  return params.toString();
}

export function salesContextHeaders(organizationId: string | null): HeadersInit {
  return organizationId ? { 'X-Organization-Id': organizationId } : {};
}

// GET /requests?kind=sell. Личный контекст — без X-Organization-Id. Токен остаётся в httpOnly-cookie.
export const getSales: SalesLoader = async (context, query, signal) => {
  const value = await apiFetch<unknown>(`/requests?${listQuery(query)}`, {
    signal,
    headers: salesContextHeaders(context.organizationId),
  });
  return salesForContext(value, context);
};
