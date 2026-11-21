import { apiFetch } from './client.ts';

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
export function getWarehouseDeleteTarget(id: string, organizationId: string | null, signal: AbortSignal) {
  return apiFetch<WarehouseDeleteTarget>(`/warehouse/items/${encodeURIComponent(id)}`, { headers: contextHeaders(organizationId), signal });
}
export function deleteWarehouseItem(id: string, organizationId: string | null, signal?: AbortSignal) {
  return apiFetch<{ id: string; deleted_at: string }>(`/warehouse/items/${encodeURIComponent(id)}`, {
    method: 'DELETE', headers: contextHeaders(organizationId), signal,
  });
}
