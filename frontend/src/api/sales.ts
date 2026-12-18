import { ApiError, apiFetch } from './client.ts';
import { warehouseItems } from './warehouse.ts';
import type {
  Sale,
  SalesContext,
  SalesLoader,
  SalesQuery,
} from '../data/mockSales.ts';
import type {
  CreateLotSaver,
  CreateRemovalSaver,
  FreeItemsLoader,
} from '../data/mockLotCreate.ts';
import {
  LOT_ERROR,
  assertLotBodyHasNoForbiddenFields,
  isFreeWarehouseItem,
  type CreateLotBody,
  type CreateRemovalBody,
} from '../sales/lotDraft.ts';

export { getSales, salesForContext } from './salesList.ts';

function contextHeaders(organizationId: string | null): HeadersInit {
  return organizationId ? { 'X-Organization-Id': organizationId } : {};
}

// Свободные позиции — GET /warehouse/items, статус «свободна» с сервера. «В лоте» и «в заявке на вывоз» в мастер не попадают.
export const getFreeWarehouseItems: FreeItemsLoader = async (context, signal) => {
  const value = await apiFetch<unknown>('/warehouse/items', {
    signal,
    headers: contextHeaders(context.organizationId),
  });
  return warehouseItems(value).items.filter(isFreeWarehouseItem);
};

function publishPayload(body: CreateLotBody) {
  return {
    kind: 'sell' as const,
    pickup_available: body.pickup_available,
    delivery_available: body.delivery_available,
    items: body.items.map((item) => ({
      warehouse_item_id: item.warehouse_item_id,
      price_per_unit: item.price_per_unit,
      min_quantity: item.min_quantity,
    })),
  };
}

// POST /requests. В теле только kind, способы получения и строки. Даты, владелец и статус не отправляются.
export const createLot: CreateLotSaver = async (context, body, signal) => {
  if (!body.items.length) throw new ApiError(400, { message: LOT_ERROR.noItems });
  const payload = publishPayload(body);
  assertLotBodyHasNoForbiddenFields(payload);
  const value = await apiFetch<unknown>('/requests', {
    method: 'POST',
    signal,
    headers: contextHeaders(context.organizationId),
    body: JSON.stringify(payload),
  });
  const id = value && typeof value === 'object' && 'id' in value && typeof value.id === 'string' ? value.id : '';
  return { id };
};

const removalForbidden = ['owner_user_id', 'owner_org_id', 'created_by', 'status', 'comment', 'location', 'radius_km'];

function removalPayload(body: CreateRemovalBody) {
  return {
    ...publishPayload(body),
    deadline_at: body.deadline_at,
    desired_date: body.desired_date,
    ...(body.desired_time ? { desired_time: body.desired_time } : {}),
  };
}

function assertRemovalBody(body: Record<string, unknown>): void {
  for (const key of removalForbidden) {
    if (key in body) throw new Error(`Forbidden field in removal body: ${key}`);
  }
}

// POST /requests для заявки на вывоз. Даты уходят только в этой ветке. Владелец, статус и площадка не отправляются.
export const createRemoval: CreateRemovalSaver = async (context, body, signal) => {
  if (!body.items.length) throw new ApiError(400, { message: LOT_ERROR.noItems });
  const payload = removalPayload(body);
  assertRemovalBody(payload);
  const value = await apiFetch<unknown>('/requests', {
    method: 'POST',
    signal,
    headers: contextHeaders(context.organizationId),
    body: JSON.stringify(payload),
  });
  const id = value && typeof value === 'object' && 'id' in value && typeof value.id === 'string' ? value.id : '';
  return { id };
};

export type { Sale, SalesContext, SalesLoader, SalesQuery, CreateLotBody, CreateLotSaver, CreateRemovalSaver, FreeItemsLoader };
