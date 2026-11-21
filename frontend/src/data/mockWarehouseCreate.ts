import type { WarehouseItemCreateRequest } from '../warehouse/itemDraft';

const FORBIDDEN = ['owner_user_id', 'owner_org_id', 'created_by', 'deleted_at', 'is_active', 'total_weight_kg', 'weight_kg'];

// Живой POST /warehouse/photos и POST /warehouse/items — задача 11.
export function mockCreateWarehouseItem(body: WarehouseItemCreateRequest, signal?: AbortSignal): Promise<void> {
  const record = body as unknown as Record<string, unknown>;
  if (FORBIDDEN.some((key) => key in record) || !body.weight_per_unit_kg || body.photos.some((photo, index) => photo.sort_order !== index)) {
    return Promise.reject(new Error('Некорректное тело позиции'));
  }
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => resolve(), 300);
    const abort = () => {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    if (signal?.aborted) abort();
    else signal?.addEventListener('abort', abort, { once: true });
  });
}
