import { ApiError, apiFetch } from './client.ts';
import { isSaleOwner, parseSale, salesContextHeaders } from './salesList.ts';
import type { Sale, SalesContext } from '../data/mockSales.ts';

export interface SaleDetail extends Sale {
  pickup_available: boolean;
  delivery_available: boolean;
}

export interface SaleItemPatch {
  id: string;
  price_per_unit: number;
  min_quantity: number;
}

export function parseSaleDetail(value: unknown, context: SalesContext): SaleDetail {
  if (!value || typeof value !== 'object') throw new Error('Некорректный ответ карточки продажи');
  const row = value as Record<string, unknown>;
  if (!isSaleOwner(row, context)) throw new ApiError(403, null);
  if (typeof row.pickup_available !== 'boolean' || typeof row.delivery_available !== 'boolean') {
    throw new Error('Некорректный ответ карточки продажи');
  }
  return {
    ...parseSale(row),
    pickup_available: row.pickup_available,
    delivery_available: row.delivery_available,
  };
}

function salePath(id: string) {
  return `/requests/${encodeURIComponent(id)}`;
}

async function requestSale(path: string, context: SalesContext, init: RequestInit): Promise<SaleDetail> {
  const value = await apiFetch<unknown>(path, {
    ...init,
    headers: salesContextHeaders(context.organizationId),
  });
  return parseSaleDetail(value, context);
}

export function getSale(id: string, context: SalesContext, signal?: AbortSignal) {
  return requestSale(salePath(id), context, { signal });
}

export function updateSale(id: string, context: SalesContext, items: SaleItemPatch[], signal?: AbortSignal) {
  const body = items.map(({ id, price_per_unit, min_quantity }) => ({ id, price_per_unit, min_quantity }));
  return requestSale(salePath(id), context, { method: 'PATCH', body: JSON.stringify(body), signal });
}

export function cancelSale(id: string, context: SalesContext, signal?: AbortSignal) {
  return requestSale(`${salePath(id)}/cancel`, context, { method: 'POST', signal });
}
