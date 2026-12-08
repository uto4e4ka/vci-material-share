import { ApiError } from '../api/client.ts';
import type { SaleDetail, SaleItemPatch } from '../api/salesEdit.ts';

export const EDIT_DEALS = 'Нельзя изменить: по лоту есть сделки';
export const CANCEL_DEALS = 'Нельзя снять: по лоту есть активные сделки';

export const EDIT_FIELDS = ['price_per_unit', 'min_quantity'] as const;
export type EditField = (typeof EDIT_FIELDS)[number];
export type EditDraft = Record<string, Record<EditField, string>>;
export type EditErrors = Record<string, Partial<Record<EditField, string>>>;

export function lotActions(sale: Pick<SaleDetail, 'sale_type' | 'status' | 'has_deals' | 'has_active_deals'>, canManage: boolean) {
  return {
    visible: canManage && sale.status === 'active' && sale.sale_type === 'lot',
    editReason: sale.has_deals ? EDIT_DEALS : undefined,
    cancelReason: sale.has_active_deals ? CANCEL_DEALS : undefined,
  };
}

export function draftFromSale(sale: SaleDetail): EditDraft {
  return Object.fromEntries(sale.items.map((item) => [item.id, {
    price_per_unit: String(item.price_per_unit),
    min_quantity: String(item.min_quantity),
  }]));
}

function decimal(value: string): number {
  const normalized = value.trim().replace(',', '.');
  return /^\+?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(normalized) ? Number(normalized) : NaN;
}

export function buildLotPatch(sale: SaleDetail, draft: EditDraft) {
  const errors: EditErrors = {};
  const body: SaleItemPatch[] = [];
  for (const item of sale.items) {
    const price = decimal(draft[item.id].price_per_unit);
    const minimum = decimal(draft[item.id].min_quantity);
    const row: EditErrors[string] = {};
    if (!Number.isFinite(price) || price <= 0) row.price_per_unit = 'Укажите цену больше нуля';
    if (!Number.isFinite(minimum) || minimum <= 0 || minimum > item.quantity) {
      row.min_quantity = 'Мин. партия должна быть больше нуля и не больше количества к продаже';
    }
    if (row.price_per_unit || row.min_quantity) errors[item.id] = row;
    else body.push({ id: item.id, price_per_unit: price, min_quantity: minimum });
  }
  return Object.keys(errors).length ? { errors, body: null } : { errors, body };
}

export function saleError(error: unknown, action: 'load' | 'save' | 'cancel') {
  if (error instanceof DOMException && error.name === 'AbortError') return { state: 'aborted' } as const;
  if (error instanceof ApiError) {
    switch (error.status) {
      case 401: return { state: 'unauthorized' } as const;
      case 403: return { state: 'forbidden', message: 'Нет доступа' } as const;
      case 404: return { state: 'notFound', message: 'Лот не найден' } as const;
      case 400:
        if (action === 'save') return { state: 'error', message: error.message } as const;
        break;
      case 409:
        if (action !== 'load') return { state: 'error', message: action === 'save' ? EDIT_DEALS : CANCEL_DEALS } as const;
        break;
    }
  }
  return {
    state: 'error',
    message: {
      load: 'Не удалось загрузить лот',
      save: 'Не удалось сохранить изменения. Повторите попытку.',
      cancel: 'Не удалось снять лот с публикации. Повторите попытку.',
    }[action],
  } as const;
}
