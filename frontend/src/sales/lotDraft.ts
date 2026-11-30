import type { WarehouseItem, WarehouseUnit } from '../data/mockWarehouse';

export type SaleKindBranch = 'lot' | 'removal';

export interface LotLineDraft {
  warehouse_item_id: string;
  title: string;
  quantity: number;
  unit: WarehouseUnit;
  site_name: string;
  price_per_unit: string;
  min_quantity: string;
}

export interface LotDraft {
  branch: SaleKindBranch;
  selectedIds: string[];
  lines: LotLineDraft[];
  pickup_available: boolean;
  delivery_available: boolean;
}

export interface LotFieldErrors {
  items?: string;
  pickup?: string;
  lines?: Record<string, { price_per_unit?: string; min_quantity?: string }>;
}

export interface CreateLotItemBody {
  warehouse_item_id: string;
  price_per_unit: number;
  min_quantity: number;
}

export interface CreateLotBody {
  kind: 'sell';
  pickup_available: boolean;
  delivery_available: boolean;
  items: CreateLotItemBody[];
}

export const LOT_ERROR = {
  noItems: 'Выберите хотя бы одну позицию',
  unavailable: 'Позиция недоступна для публикации',
  price: 'Укажите цену больше нуля',
  minQty: 'Минимальная партия должна быть больше нуля и не больше остатка',
  pickup: 'Выберите хотя бы один способ получения',
  conflict: 'Позиция уже выставлена в другой продаже',
  noDates: 'У лота нет срока и желаемой даты',
} as const;

export const FREE_STATUS = 'свободна';

export function isFreeWarehouseItem(item: Pick<WarehouseItem, 'ui_status_label'>): boolean {
  return item.ui_status_label.trim().toLowerCase() === FREE_STATUS;
}

export function emptyLotDraft(preselectedIds: string[] = []): LotDraft {
  return {
    branch: 'lot',
    selectedIds: [...preselectedIds],
    lines: [],
    pickup_available: true,
    delivery_available: true,
  };
}

export function linesFromItems(items: WarehouseItem[], selectedIds: string[], previous: LotLineDraft[]): LotLineDraft[] {
  const prev = new Map(previous.map((line) => [line.warehouse_item_id, line]));
  return selectedIds.flatMap((id) => {
    const item = items.find((row) => row.id === id);
    if (!item || !isFreeWarehouseItem(item)) return [];
    const existing = prev.get(id);
    return [{
      warehouse_item_id: item.id,
      title: item.title,
      quantity: item.quantity,
      unit: item.unit,
      site_name: item.site_name,
      price_per_unit: existing?.price_per_unit ?? '',
      min_quantity: existing?.min_quantity ?? '1',
    }];
  });
}

function parsePositive(value: string): number | null {
  const normalized = value.trim().replace(',', '.');
  if (!normalized) return null;
  const num = Number(normalized);
  if (!Number.isFinite(num)) return null;
  return num;
}

export function isLotDraftDirty(draft: LotDraft): boolean {
  if (draft.selectedIds.length > 0) return true;
  if (draft.branch !== 'lot') return true;
  if (!draft.pickup_available || !draft.delivery_available) return true;
  return draft.lines.some((line) => line.price_per_unit.trim() !== '' || line.min_quantity.trim() !== '1');
}

export function validateLotDraft(draft: LotDraft, availableIds: Set<string>): LotFieldErrors {
  const errors: LotFieldErrors = {};
  if (draft.selectedIds.length === 0) {
    errors.items = LOT_ERROR.noItems;
  } else if (draft.selectedIds.some((id) => !availableIds.has(id))) {
    errors.items = LOT_ERROR.unavailable;
  }

  const lineErrors: NonNullable<LotFieldErrors['lines']> = {};
  for (const line of draft.lines) {
    const price = parsePositive(line.price_per_unit);
    const minQty = parsePositive(line.min_quantity);
    const row: { price_per_unit?: string; min_quantity?: string } = {};
    if (price === null || price <= 0) row.price_per_unit = LOT_ERROR.price;
    if (minQty === null || minQty <= 0 || minQty > line.quantity) row.min_quantity = LOT_ERROR.minQty;
    if (row.price_per_unit || row.min_quantity) lineErrors[line.warehouse_item_id] = row;
  }
  if (Object.keys(lineErrors).length) errors.lines = lineErrors;

  if (!draft.pickup_available && !draft.delivery_available) {
    errors.pickup = LOT_ERROR.pickup;
  }
  return errors;
}

export function buildCreateLotBody(draft: LotDraft): CreateLotBody {
  if (draft.branch !== 'lot') {
    throw new Error(LOT_ERROR.noDates);
  }
  return {
    kind: 'sell',
    pickup_available: draft.pickup_available,
    delivery_available: draft.delivery_available,
    items: draft.lines.map((line) => ({
      warehouse_item_id: line.warehouse_item_id,
      price_per_unit: Number(line.price_per_unit.trim().replace(',', '.')),
      min_quantity: Number(line.min_quantity.trim().replace(',', '.')),
    })),
  };
}

export function assertLotBodyHasNoForbiddenFields(body: Record<string, unknown>): void {
  const forbidden = [
    'owner_user_id', 'owner_org_id', 'created_by', 'status', 'comment',
    'location', 'radius_km', 'deadline_at', 'desired_date', 'desired_time',
  ];
  for (const key of forbidden) {
    if (key in body) throw new Error(`Forbidden field in lot body: ${key}`);
  }
}
