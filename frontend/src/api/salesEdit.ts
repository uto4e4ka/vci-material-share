import { ApiError, apiFetch } from './client.ts';
import { isSaleOwner, parseSale, salesContextHeaders } from './salesList.ts';
import type { Sale, SaleStatus, SalesContext } from '../data/mockSales.ts';

export type SaleCardStatus = SaleStatus | 'expired';

export interface SaleDetail extends Omit<Sale, 'status'> {
  status: SaleCardStatus;
  pickup_available: boolean;
  delivery_available: boolean;
  desired_date: string | null;
  desired_time: string | null;
}

export interface SaleReadOptions {
  isAdmin?: boolean;
}

export interface SaleItemPatch {
  id: string;
  price_per_unit: number;
  min_quantity: number;
}

const CARD_INVALID = 'Некорректный ответ карточки продажи';

function rawStatus(row: Record<string, unknown>): string | undefined {
  const value = row.request_status ?? row.status;
  return typeof value === 'string' ? value.trim().toLowerCase() : undefined;
}

function withoutExpired(row: Record<string, unknown>): Record<string, unknown> {
  const next = { ...row };
  if (typeof next.request_status === 'string' && next.request_status.trim().toLowerCase() === 'expired') {
    next.request_status = 'active';
  }
  if (typeof next.status === 'string' && next.status.trim().toLowerCase() === 'expired') {
    next.status = 'active';
  }
  return next;
}

function optionalSchedule(row: Record<string, unknown>, key: 'desired_date' | 'desired_time'): string | null {
  if (!(key in row) || row[key] == null || row[key] === '') return null;
  if (typeof row[key] !== 'string') throw new Error(CARD_INVALID);
  const pattern = key === 'desired_date' ? /^(\d{4}-\d{2}-\d{2})/ : /^(\d{2}:\d{2})/;
  const match = pattern.exec(row[key]);
  if (!match) throw new Error(CARD_INVALID);
  return match[1];
}

export function parseSaleDetail(value: unknown, context: SalesContext, options?: SaleReadOptions): SaleDetail {
  if (!value || typeof value !== 'object') throw new Error(CARD_INVALID);
  const row = value as Record<string, unknown>;
  const admin = options?.isAdmin === true;
  if (!admin && !isSaleOwner(row, context)) throw new ApiError(403, null);
  if (typeof row.pickup_available !== 'boolean' || typeof row.delivery_available !== 'boolean') {
    throw new Error(CARD_INVALID);
  }
  const expired = rawStatus(row) === 'expired';
  const sale = parseSale(expired ? withoutExpired(row) : row);
  if (admin && sale.sale_type !== 'removal' && !isSaleOwner(row, context)) throw new ApiError(403, null);
  return {
    ...sale,
    status: expired ? 'expired' : sale.status,
    pickup_available: row.pickup_available,
    delivery_available: row.delivery_available,
    desired_date: optionalSchedule(row, 'desired_date'),
    desired_time: optionalSchedule(row, 'desired_time'),
  };
}

function salePath(id: string) {
  return `/requests/${encodeURIComponent(id)}`;
}

async function requestSale(
  path: string,
  context: SalesContext,
  init: RequestInit,
  options?: SaleReadOptions,
): Promise<SaleDetail> {
  const value = await apiFetch<unknown>(path, {
    ...init,
    headers: salesContextHeaders(context.organizationId),
  });
  return parseSaleDetail(value, context, options);
}

export function getSale(id: string, context: SalesContext, signal?: AbortSignal, options?: SaleReadOptions) {
  return requestSale(salePath(id), context, { signal }, options);
}

export function updateSale(id: string, context: SalesContext, items: SaleItemPatch[], signal?: AbortSignal) {
  const body = items.map(({ id, price_per_unit, min_quantity }) => ({ id, price_per_unit, min_quantity }));
  return requestSale(salePath(id), context, { method: 'PATCH', body: JSON.stringify(body), signal });
}

export function cancelSale(id: string, context: SalesContext, signal?: AbortSignal) {
  return requestSale(`${salePath(id)}/cancel`, context, { method: 'POST', signal });
}
