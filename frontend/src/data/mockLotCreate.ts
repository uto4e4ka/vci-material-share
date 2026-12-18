// Вымышленные данные превью и тестов. Страница /sales/new ходит в GET /warehouse/items и POST /requests.
import { ApiError } from '../api/client.ts';
import type { CreateLotBody, CreateRemovalBody } from '../sales/lotDraft.ts';
import { LOT_ERROR, assertLotBodyHasNoForbiddenFields, isFreeWarehouseItem } from '../sales/lotDraft.ts';
import { mockWarehouse, type WarehouseContext, type WarehouseItem, type WarehouseSnapshot } from './mockWarehouse.ts';
import type { SalesContext } from './mockSales.ts';

export type FreeItemsLoader = (context: WarehouseContext, signal: AbortSignal) => Promise<WarehouseItem[]>;

export type CreateLotResult = { id: string };

export type CreateLotSaver = (
  context: SalesContext,
  body: CreateLotBody,
  signal: AbortSignal,
) => Promise<CreateLotResult>;

export type CreateRemovalSaver = (
  context: SalesContext,
  body: CreateRemovalBody,
  signal: AbortSignal,
) => Promise<CreateLotResult>;

// Свободные позиции для мастера уже получены из API, а не из mockWarehouse.
export const mockCreateRemoval: CreateRemovalSaver = async (_context, body, signal) => {
  signal.throwIfAborted();
  if (!body.items.length) throw new ApiError(400, { message: LOT_ERROR.noItems });
  return { id: crypto.randomUUID() };
};

export function freeWarehouseItems(snapshot: WarehouseSnapshot): WarehouseItem[] {
  return snapshot.items.filter(isFreeWarehouseItem);
}

export const loadMockFreeWarehouseItems: FreeItemsLoader = (context, signal) =>
  new Promise((resolve, reject) => {
    const abort = () => {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', abort);
      resolve(freeWarehouseItems(mockWarehouse(context)));
    }, 300);
    if (signal.aborted) abort();
    else signal.addEventListener('abort', abort, { once: true });
  });

export const mockCreateLot: CreateLotSaver = (context, body, signal) =>
  new Promise((resolve, reject) => {
    const abort = () => {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', abort);
      try {
        assertLotBodyHasNoForbiddenFields(body as unknown as Record<string, unknown>);
        if (body.kind !== 'sell') throw new ApiError(400, { message: 'Некорректный вид заявки' });
        if (!body.items.length) throw new ApiError(400, { message: LOT_ERROR.noItems });
        if (!body.pickup_available && !body.delivery_available) {
          throw new ApiError(400, { message: LOT_ERROR.pickup });
        }
        const free = new Set(freeWarehouseItems(mockWarehouse(context)).map((item) => item.id));
        for (const item of body.items) {
          if (!free.has(item.warehouse_item_id)) {
            throw new ApiError(409, { message: LOT_ERROR.conflict });
          }
          if (!(item.price_per_unit > 0)) throw new ApiError(400, { message: LOT_ERROR.price });
          if (!(item.min_quantity > 0)) throw new ApiError(400, { message: LOT_ERROR.minQty });
        }
        const prefix = context.organizationId ?? context.userId;
        resolve({ id: `${prefix}-lot-${Date.now()}` });
      } catch (error) {
        reject(error);
      }
    }, 350);
    if (signal.aborted) abort();
    else signal.addEventListener('abort', abort, { once: true });
  });
