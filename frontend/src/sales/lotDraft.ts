import type { WarehouseItem, WarehouseUnit } from '../data/mockWarehouse';

export type SaleKindBranch = 'lot' | 'removal';
export const REMOVAL_PUBLISHED = 'Заявка на вывоз опубликована';

export interface LotLineDraft {
  warehouse_item_id: string;
  title: string;
  quantity: number;
  unit: WarehouseUnit;
  site_name: string;
  price_per_unit: string;
  min_quantity: string;
}

interface RemovalDates {
  deadline_at: string;
  desired_date: string;
  desired_time: string;
}

const emptyRemovalDates: RemovalDates = { deadline_at: '', desired_date: '', desired_time: '' };

export interface LotDraft extends RemovalDates {
  branch: SaleKindBranch;
  selectedIds: string[];
  lines: LotLineDraft[];
  pickup_available: boolean;
  delivery_available: boolean;
}

export interface LotFieldErrors extends Partial<RemovalDates> {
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

export type CreateRemovalBody = CreateLotBody & Omit<RemovalDates, 'desired_time'> & Pick<Partial<RemovalDates>, 'desired_time'>;

const REMOVAL_ERROR = {
  deadlineRequired: 'Укажите срок актуальности',
  deadlineWithDate: 'Желаемая дата задаётся только вместе со сроком актуальности',
  deadlinePast: 'Срок должен быть позже текущего момента',
  dateRequired: 'Укажите желаемую дату вывоза',
  dateAfterDeadline: 'Желаемая дата не может быть позже срока',
  datePast: 'Желаемая дата не может быть раньше сегодняшней',
  invalidFormat: 'Недопустимый формат даты',
};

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
    ...emptyRemovalDates,
    selectedIds: [...preselectedIds],
    lines: [],
    pickup_available: true,
    delivery_available: true,
  };
}

export function changeSaleBranch(draft: LotDraft, branch: SaleKindBranch): LotDraft {
  return branch === 'lot' ? { ...draft, branch, ...emptyRemovalDates } : { ...draft, branch };
}

const pad = (value: number) => String(value).padStart(2, '0');

function localDate(date: Date): string {
  return `${String(date.getFullYear()).padStart(4, '0')}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function parseLocalDeadline(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const date = new Date(value);
  if (`${localDate(date)}T${pad(date.getHours())}:${pad(date.getMinutes())}` !== value) return null;
  return date;
}

function validateRemovalDates(draft: LotDraft, now: Date): Partial<RemovalDates> {
  const { deadline_at, desired_date, desired_time } = draft;
  const errors: Partial<RemovalDates> = {};
  const deadline = parseLocalDeadline(deadline_at);
  if (!deadline_at) errors.deadline_at = REMOVAL_ERROR.deadlineRequired;
  else if (!deadline) errors.deadline_at = REMOVAL_ERROR.invalidFormat;
  else if (deadline <= now) errors.deadline_at = REMOVAL_ERROR.deadlinePast;

  const calendarDate = new Date(`${desired_date}T00:00:00Z`);
  if (!desired_date) errors.desired_date = REMOVAL_ERROR.dateRequired;
  else if (!/^\d{4}-\d{2}-\d{2}$/.test(desired_date) ||
    !Number.isFinite(calendarDate.getTime()) || !calendarDate.toISOString().startsWith(`${desired_date}T`)) {
    errors.desired_date = REMOVAL_ERROR.invalidFormat;
  } else if (deadline && desired_date > localDate(deadline)) {
    errors.desired_date = REMOVAL_ERROR.dateAfterDeadline;
  } else if (desired_date < localDate(now)) {
    errors.desired_date = REMOVAL_ERROR.datePast;
  }

  if (desired_time && desired_date && !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(desired_time)) {
    errors.desired_time = REMOVAL_ERROR.invalidFormat;
  }
  return errors;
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
  if (draft.deadline_at || draft.desired_date || draft.desired_time) return true;
  if (!draft.pickup_available || !draft.delivery_available) return true;
  return draft.lines.some((line) => line.price_per_unit.trim() !== '' || line.min_quantity.trim() !== '1');
}

export function validateLotDraft(draft: LotDraft, availableIds: Set<string>, now = new Date()): LotFieldErrors {
  const errors: LotFieldErrors = draft.branch === 'removal' ? validateRemovalDates(draft, now) : {};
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
  return buildSellBody(draft);
}

export function buildCreateRemovalBody(draft: LotDraft): CreateRemovalBody {
  const deadline = parseLocalDeadline(draft.deadline_at);
  if (!deadline) throw new Error(REMOVAL_ERROR.invalidFormat);
  const offset = -deadline.getTimezoneOffset();
  const minutes = Math.abs(offset);
  return {
    ...buildSellBody(draft),
    deadline_at: `${draft.deadline_at}:00${offset < 0 ? '-' : '+'}${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`,
    desired_date: draft.desired_date,
    ...(draft.desired_date && draft.desired_time ? { desired_time: draft.desired_time } : {}),
  };
}

function buildSellBody(draft: LotDraft): CreateLotBody {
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

const GENERIC_API = /^Ошибка запроса \(\d+\)$/;

function appendMessage(current: string | undefined, message: string): string {
  if (!current) return message;
  if (current === message || current.includes(message)) return current;
  return `${current}. ${message}`;
}

function fieldName(raw: string): { index: number | null; name: string } | null {
  const match = raw.trim().match(/^(?:items\[(\d+)\]\.)?([A-Za-z][A-Za-z0-9_]*)$/);
  if (!match) return null;
  return {
    index: match[1] == null ? null : Number(match[1]),
    name: match[2].replace(/_/g, '').toLowerCase(),
  };
}

function assignLine(
  fields: LotFieldErrors,
  lineIds: readonly string[],
  index: number | null,
  key: 'price_per_unit' | 'min_quantity',
  message: string,
): boolean {
  const targets = index == null ? [...lineIds] : (lineIds[index] ? [lineIds[index]] : []);
  if (!targets.length) return false;
  fields.lines ??= {};
  for (const id of targets) {
    const row = fields.lines[id] ?? {};
    row[key] = appendMessage(row[key], message);
    fields.lines[id] = row;
  }
  return true;
}

function assignFieldKey(fields: LotFieldErrors, lineIds: readonly string[], key: string, message: string): boolean {
  const parsed = fieldName(key);
  if (!parsed) return false;
  if (parsed.name === 'items' || parsed.name === 'warehouseitemid') {
    fields.items = appendMessage(fields.items, message);
    return true;
  }
  if (parsed.name === 'pickupavailable' || parsed.name === 'deliveryavailable') {
    fields.pickup = appendMessage(fields.pickup, message);
    return true;
  }
  if (parsed.name === 'priceperunit') return assignLine(fields, lineIds, parsed.index, 'price_per_unit', message);
  if (parsed.name === 'minquantity') return assignLine(fields, lineIds, parsed.index, 'min_quantity', message);
  return false;
}

function applyKnownMessage(fields: LotFieldErrors, lineIds: readonly string[], message: string): boolean {
  if (message === LOT_ERROR.noItems || message === LOT_ERROR.unavailable) {
    fields.items = appendMessage(fields.items, message);
    return true;
  }
  if (message === LOT_ERROR.pickup) {
    fields.pickup = appendMessage(fields.pickup, message);
    return true;
  }
  if (message === LOT_ERROR.price) return assignLine(fields, lineIds, null, 'price_per_unit', message);
  if (message === LOT_ERROR.minQty) return assignLine(fields, lineIds, null, 'min_quantity', message);
  return false;
}

function hasLotFieldErrors(fields: LotFieldErrors): boolean {
  return Boolean(fields.items || fields.pickup || fields.deadline_at || fields.desired_date || fields.desired_time ||
    (fields.lines && Object.keys(fields.lines).length));
}

// 400 §6.2: известный текст и fields с именем поля садятся на контрол. Срок и запрещённые поля остаются плашкой — в мастере лота их нет.
export function lotFieldErrors(
  body: unknown,
  lineIds: readonly string[],
  branch: SaleKindBranch = 'lot',
): { fields: LotFieldErrors; message?: string } {
  const fields: LotFieldErrors = {};
  const banners: string[] = [];
  if (!body || typeof body !== 'object') return { fields };

  const assignRemovalError = (key: string, message: string): boolean => {
    if (branch !== 'removal') return false;
    switch (fieldName(key)?.name) {
      case 'deadlineat': fields.deadline_at = message; return true;
      case 'desireddate': fields.desired_date = message; return true;
      case 'desiredtime': fields.desired_time = message; return true;
    }
    switch (message) {
      case REMOVAL_ERROR.deadlineRequired:
      case REMOVAL_ERROR.deadlineWithDate:
      case REMOVAL_ERROR.deadlinePast:
        fields.deadline_at ??= message;
        return true;
      case REMOVAL_ERROR.dateRequired:
      case REMOVAL_ERROR.datePast:
      case REMOVAL_ERROR.dateAfterDeadline:
        fields.desired_date ??= message;
        return true;
    }
    return false;
  };

  if ('fields' in body && body.fields && typeof body.fields === 'object' && !Array.isArray(body.fields)) {
    for (const [key, raw] of Object.entries(body.fields)) {
      if (typeof raw !== 'string' || !raw.trim()) continue;
      const message = raw.trim();
      if (!assignRemovalError(key, message) && !assignFieldKey(fields, lineIds, key, message) &&
        !applyKnownMessage(fields, lineIds, message)) {
        banners.push(message);
      }
    }
  }

  if ('message' in body && typeof body.message === 'string' && body.message.trim()) {
    const message = body.message.trim();
    if (!assignRemovalError('', message) && !applyKnownMessage(fields, lineIds, message) &&
      !banners.includes(message)) banners.push(message);
  }

  return { fields, message: banners.join(' ') || undefined };
}

export function lotConflictMessage(message: string): string {
  const text = message.trim();
  if (!text || GENERIC_API.test(text)) return LOT_ERROR.conflict;
  return text;
}

export function lotErrorBanner(fallback: string, mapped: { fields: LotFieldErrors; message?: string }): string {
  if (mapped.message) return mapped.message;
  if (hasLotFieldErrors(mapped.fields)) return '';
  const text = fallback.trim();
  if (!text || GENERIC_API.test(text)) return 'Проверьте поля формы';
  return text;
}
