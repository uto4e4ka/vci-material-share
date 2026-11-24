import type { WarehouseUnit } from '../data/mockWarehouse';

export const CONDITIONS = [
  { value: 'new', label: 'Новый' },
  { value: 'used', label: 'Б/у' },
  { value: 'remains', label: 'Остатки' },
] as const;

export type ItemCondition = (typeof CONDITIONS)[number]['value'];

export const PHOTO_LIMIT = 5;
export const PHOTO_MAX_BYTES = 10 * 1024 * 1024;

const UNITS: readonly WarehouseUnit[] = ['kg', 't', 'm2', 'm3', 'pcs', 'bag', 'pallet', 'l'];

function isUnit(value: string): value is WarehouseUnit {
  return (UNITS as readonly string[]).includes(value);
}

export interface ItemDraft {
  title: string;
  categoryId: string;
  description: string;
  condition: '' | ItemCondition;
  quantity: string;
  unit: '' | WarehouseUnit;
  lengthCm: string;
  widthCm: string;
  heightCm: string;
  totalWeightKg: string;
  volumeM3: string;
  siteId: string;
  storageConditions: string;
  loadingRequired: boolean;
  unloadingRequired: boolean;
}

export interface PhotoMeta {
  name: string;
  type: string;
  size: number;
}

export interface ItemFieldErrors {
  title?: string;
  categoryId?: string;
  description?: string;
  condition?: string;
  quantity?: string;
  unit?: string;
  dimensions?: string;
  totalWeightKg?: string;
  volumeM3?: string;
  siteId?: string;
  storageConditions?: string;
  loadingRequired?: string;
  unloadingRequired?: string;
  photos?: string;
}

const createErrorFields = new Map<string, keyof ItemFieldErrors>([
  ['title', 'title'], ['categoryid', 'categoryId'], ['description', 'description'],
  ['condition', 'condition'], ['quantity', 'quantity'], ['unit', 'unit'],
  ['lengthcm', 'dimensions'], ['widthcm', 'dimensions'], ['heightcm', 'dimensions'],
  ['weightperunitkg', 'totalWeightKg'], ['volumeperunitm3', 'volumeM3'],
  ['siteid', 'siteId'], ['storageconditions', 'storageConditions'],
  ['loadingrequired', 'loadingRequired'], ['unloadingrequired', 'unloadingRequired'],
  ['photos', 'photos'], ['file', 'photos'],
]);

export function parseCreateErrors(body: unknown): { fields: ItemFieldErrors; message?: string } {
  const fields: ItemFieldErrors = {};
  if (!body || typeof body !== 'object') return { fields };

  const fieldFor = (key: string) => createErrorFields.get(key.split(/\.|\[/, 1)[0].replaceAll('_', '').toLowerCase());
  const messages: string[] = [];
  if ('fields' in body && body.fields && typeof body.fields === 'object') {
    for (const [key, message] of Object.entries(body.fields)) {
      if (typeof message !== 'string' || !message.trim()) continue;
      const field = fieldFor(key);
      if (field) fields[field] = fields[field] ? `${fields[field]}. ${message}` : message;
      else messages.push(message);
    }
  }
  if ('message' in body && typeof body.message === 'string' && body.message.trim()) {
    const message = body.message;
    if (/фото|sort_?order/i.test(message)) fields.photos ??= message;
    else if (message === 'Выберите активную площадку') fields.siteId ??= message;
    else if (message === 'У категории не должно быть потомков') fields.categoryId ??= message;
    else {
      const field = fieldFor(message.match(/[a-z][a-z_]+/i)?.[0] ?? '');
      if (field) fields[field] ??= message;
      else if (!Object.keys(fields).length) messages.push(message);
    }
  }
  return { fields, message: messages.join(' ') || undefined };
}

export interface WarehouseItemCreateRequest {
  category_id: number;
  title: string;
  description?: string;
  condition: ItemCondition;
  quantity: number;
  unit: WarehouseUnit;
  length_cm: number;
  width_cm: number;
  height_cm: number;
  weight_per_unit_kg: number;
  volume_per_unit_m3: number;
  site_id: string;
  storage_conditions?: string;
  loading_required: boolean;
  unloading_required: boolean;
  photos: { url: string; sort_order: number }[];
}

export const emptyItemDraft = (): ItemDraft => ({
  title: '',
  categoryId: '',
  description: '',
  condition: '',
  quantity: '',
  unit: '',
  lengthCm: '',
  widthCm: '',
  heightCm: '',
  totalWeightKg: '',
  volumeM3: '',
  siteId: '',
  storageConditions: '',
  loadingRequired: false,
  unloadingRequired: false,
});

const normalize = (raw: string) => raw.trim().replace(/\s/g, '').replace(',', '.');

function parsePositive(raw: string, maxFraction: number): number | null {
  const text = normalize(raw);
  if (!/^\d+(\.\d+)?$/.test(text)) return null;
  const fraction = text.includes('.') ? text.split('.')[1].length : 0;
  if (fraction > maxFraction) return null;
  const value = Number(text);
  return value > 0 ? value : null;
}

function parsePositiveInt(raw: string): number | null {
  const text = raw.trim();
  if (!/^\d+$/.test(text)) return null;
  const value = Number(text);
  return Number.isInteger(value) && value > 0 ? value : null;
}

export function weightPerUnitKg(totalRaw: string, quantityRaw: string): number | null {
  const total = parsePositive(totalRaw, 3);
  const quantity = parsePositive(quantityRaw, 2);
  if (total === null || quantity === null) return null;
  const value = Math.round((total / quantity) * 1000) / 1000;
  return value > 0 ? value : null;
}

export function isAllowedPhoto(file: PhotoMeta): boolean {
  if (!Number.isFinite(file.size) || file.size <= 0 || file.size > PHOTO_MAX_BYTES) return false;
  const type = file.type.toLowerCase();
  if (type === 'image/jpeg' || type === 'image/jpg' || type === 'image/png' || type === 'image/webp') return true;
  const name = file.name.toLowerCase();
  return name.endsWith('.jpg') || name.endsWith('.jpeg') || name.endsWith('.png') || name.endsWith('.webp');
}

export function photoProblem(files: readonly PhotoMeta[]): string | null {
  if (files.length < 1 || files.length > PHOTO_LIMIT) return 'Загрузите от 1 до 5 фото';
  if (files.some((file) => !isAllowedPhoto(file))) return 'Допустимы JPG, PNG, WEBP до 10 МБ';
  return null;
}

export function isItemDraftDirty(draft: ItemDraft, photoCount: number): boolean {
  return Boolean(
    draft.title.trim()
    || draft.categoryId
    || draft.description.trim()
    || draft.condition
    || draft.quantity.trim()
    || draft.unit
    || draft.lengthCm.trim()
    || draft.widthCm.trim()
    || draft.heightCm.trim()
    || draft.totalWeightKg.trim()
    || draft.volumeM3.trim()
    || draft.siteId
    || draft.storageConditions.trim()
    || draft.loadingRequired
    || draft.unloadingRequired
    || photoCount > 0,
  );
}

export function validateItemDraft(
  draft: ItemDraft,
  photos: readonly PhotoMeta[],
  options: { activeSiteIds: readonly string[]; categoryIds: readonly number[] },
): ItemFieldErrors {
  const errors: ItemFieldErrors = {};
  if (!draft.title.trim()) errors.title = 'Введите название';

  const categoryId = Number(draft.categoryId);
  if (!draft.categoryId || !Number.isInteger(categoryId) || !options.categoryIds.includes(categoryId)) {
    errors.categoryId = 'Выберите конечную категорию';
  }
  if (draft.condition !== 'new' && draft.condition !== 'used' && draft.condition !== 'remains') {
    errors.condition = 'Выберите состояние';
  }
  if (parsePositive(draft.quantity, 2) === null) errors.quantity = 'Укажите количество больше 0';
  if (!isUnit(draft.unit)) errors.unit = 'Выберите единицу';
  if (
    parsePositiveInt(draft.lengthCm) === null
    || parsePositiveInt(draft.widthCm) === null
    || parsePositiveInt(draft.heightCm) === null
  ) {
    errors.dimensions = 'Укажите габариты больше 0';
  }
  if (parsePositive(draft.totalWeightKg, 3) === null || (parsePositive(draft.quantity, 2) !== null && weightPerUnitKg(draft.totalWeightKg, draft.quantity) === null)) {
    errors.totalWeightKg = 'Укажите вес больше 0';
  }
  if (parsePositive(draft.volumeM3, 4) === null) errors.volumeM3 = 'Укажите объём больше 0';

  if (!options.activeSiteIds.length || !draft.siteId) errors.siteId = 'Выберите площадку';
  else if (!options.activeSiteIds.includes(draft.siteId)) errors.siteId = 'Выберите активную площадку';

  const photosError = photoProblem(photos);
  if (photosError) errors.photos = photosError;
  return errors;
}

export function mockPhotoUrls(count: number): string[] {
  return Array.from({ length: count }, (_, index) => `mock-photo-${index}`);
}

export function buildCreateRequest(draft: ItemDraft, photoUrls: readonly string[]): WarehouseItemCreateRequest {
  const quantity = parsePositive(draft.quantity, 2);
  const weight = weightPerUnitKg(draft.totalWeightKg, draft.quantity);
  const volume = parsePositive(draft.volumeM3, 4);
  const length = parsePositiveInt(draft.lengthCm);
  const width = parsePositiveInt(draft.widthCm);
  const height = parsePositiveInt(draft.heightCm);
  const condition = draft.condition;
  const unit = draft.unit;
  if (
    quantity === null || weight === null || volume === null
    || length === null || width === null || height === null
    || (condition !== 'new' && condition !== 'used' && condition !== 'remains')
    || !isUnit(unit)
    || photoUrls.length < 1 || photoUrls.length > PHOTO_LIMIT
  ) {
    throw new Error('Форма не прошла проверку');
  }

  const request: WarehouseItemCreateRequest = {
    category_id: Number(draft.categoryId),
    title: draft.title.trim(),
    condition,
    quantity,
    unit,
    length_cm: length,
    width_cm: width,
    height_cm: height,
    weight_per_unit_kg: weight,
    volume_per_unit_m3: volume,
    site_id: draft.siteId,
    loading_required: draft.loadingRequired,
    unloading_required: draft.unloadingRequired,
    photos: photoUrls.map((url, sort_order) => ({ url, sort_order })),
  };
  const description = draft.description.trim();
  if (description) request.description = description;
  const storage = draft.storageConditions.trim();
  if (storage) request.storage_conditions = storage;
  return request;
}

export interface EditablePhoto {
  kind: 'existing' | 'new';
  url: string;
  uploadedUrl?: string;
  meta?: PhotoMeta;
}

export interface WarehouseItemEditableSource {
  category_id: number;
  title: string;
  description: string | null;
  condition: ItemCondition;
  quantity: number;
  unit: WarehouseUnit;
  length_cm: number;
  width_cm: number;
  height_cm: number;
  weight_per_unit_kg: number;
  volume_per_unit_m3: number;
  site_id: string;
  storage_conditions: string | null;
  loading_required: boolean;
  unloading_required: boolean;
}

function formatNumberInput(value: number, maxFraction: number): string {
  const rounded = Math.round(value * (10 ** maxFraction)) / (10 ** maxFraction);
  return String(rounded).replace('.', ',');
}

export function draftFromWarehouseItem(item: WarehouseItemEditableSource): ItemDraft {
  const totalWeight = Math.round(item.weight_per_unit_kg * item.quantity * 1000) / 1000;
  return {
    title: item.title,
    categoryId: String(item.category_id),
    description: item.description ?? '',
    condition: item.condition,
    quantity: formatNumberInput(item.quantity, 2),
    unit: item.unit,
    lengthCm: String(item.length_cm),
    widthCm: String(item.width_cm),
    heightCm: String(item.height_cm),
    totalWeightKg: formatNumberInput(totalWeight, 3),
    volumeM3: formatNumberInput(item.volume_per_unit_m3, 4),
    siteId: item.site_id,
    storageConditions: item.storage_conditions ?? '',
    loadingRequired: item.loading_required,
    unloadingRequired: item.unloading_required,
  };
}

export function isEditDraftDirty(
  draft: ItemDraft,
  baseline: ItemDraft,
  photos: readonly EditablePhoto[],
  baselinePhotoUrls: readonly string[],
): boolean {
  const draftChanged = (Object.keys(baseline) as (keyof ItemDraft)[]).some((key) => draft[key] !== baseline[key]);
  if (draftChanged) return true;
  if (photos.length !== baselinePhotoUrls.length) return true;
  return photos.some((photo, index) => photo.kind !== 'existing' || photo.url !== baselinePhotoUrls[index]);
}

export function validateEditItemDraft(
  draft: ItemDraft,
  photos: readonly EditablePhoto[],
  options: { selectableSiteIds: readonly string[]; categoryIds: readonly number[] },
): ItemFieldErrors {
  const errors: ItemFieldErrors = {};
  if (!draft.title.trim()) errors.title = 'Введите название';

  const categoryId = Number(draft.categoryId);
  if (!draft.categoryId || !Number.isInteger(categoryId) || !options.categoryIds.includes(categoryId)) {
    errors.categoryId = 'Выберите конечную категорию';
  }
  if (draft.condition !== 'new' && draft.condition !== 'used' && draft.condition !== 'remains') {
    errors.condition = 'Выберите состояние';
  }
  if (parsePositive(draft.quantity, 2) === null) errors.quantity = 'Укажите количество больше 0';
  if (!isUnit(draft.unit)) errors.unit = 'Выберите единицу';
  if (
    parsePositiveInt(draft.lengthCm) === null
    || parsePositiveInt(draft.widthCm) === null
    || parsePositiveInt(draft.heightCm) === null
  ) {
    errors.dimensions = 'Укажите габариты больше 0';
  }
  if (
    parsePositive(draft.totalWeightKg, 3) === null
    || (parsePositive(draft.quantity, 2) !== null && weightPerUnitKg(draft.totalWeightKg, draft.quantity) === null)
  ) {
    errors.totalWeightKg = 'Укажите вес больше 0';
  }
  if (parsePositive(draft.volumeM3, 4) === null) errors.volumeM3 = 'Укажите объём больше 0';

  if (!draft.siteId) errors.siteId = 'Выберите площадку';
  else if (!options.selectableSiteIds.includes(draft.siteId)) errors.siteId = 'Выберите активную площадку';

  if (photos.length < 1 || photos.length > PHOTO_LIMIT) {
    errors.photos = 'Загрузите от 1 до 5 фото';
  } else if (photos.some((photo) => photo.kind === 'new' && (!photo.meta || !isAllowedPhoto(photo.meta)))) {
    errors.photos = 'Допустимы JPG, PNG, WEBP до 10 МБ';
  }
  return errors;
}

export interface WarehouseItemPatchPayload {
  category_id?: number;
  title?: string;
  description?: string | null;
  condition?: ItemCondition;
  quantity?: number;
  unit?: WarehouseUnit;
  length_cm?: number;
  width_cm?: number;
  height_cm?: number;
  weight_per_unit_kg?: number;
  volume_per_unit_m3?: number;
  site_id?: string;
  storage_conditions?: string | null;
  loading_required?: boolean;
  unloading_required?: boolean;
  photos?: { url: string; sort_order: number }[];
}

export function buildUpdateRequest(
  draft: ItemDraft,
  baseline: ItemDraft,
  photoUrls: readonly string[],
  baselinePhotoUrls: readonly string[],
): WarehouseItemPatchPayload {
  const quantity = parsePositive(draft.quantity, 2);
  const weight = weightPerUnitKg(draft.totalWeightKg, draft.quantity);
  const volume = parsePositive(draft.volumeM3, 4);
  const length = parsePositiveInt(draft.lengthCm);
  const width = parsePositiveInt(draft.widthCm);
  const height = parsePositiveInt(draft.heightCm);
  const condition = draft.condition;
  const unit = draft.unit;
  if (
    quantity === null || weight === null || volume === null
    || length === null || width === null || height === null
    || (condition !== 'new' && condition !== 'used' && condition !== 'remains')
    || !isUnit(unit)
    || photoUrls.length < 1 || photoUrls.length > PHOTO_LIMIT
  ) {
    throw new Error('Форма не прошла проверку');
  }

  const patch: WarehouseItemPatchPayload = {
    category_id: Number(draft.categoryId),
    title: draft.title.trim(),
    condition,
    quantity,
    unit,
    length_cm: length,
    width_cm: width,
    height_cm: height,
    weight_per_unit_kg: weight,
    volume_per_unit_m3: volume,
    site_id: draft.siteId,
    loading_required: draft.loadingRequired,
    unloading_required: draft.unloadingRequired,
  };

  const description = draft.description.trim();
  const baseDescription = baseline.description.trim();
  if (description !== baseDescription) {
    patch.description = description || null;
  }

  const storage = draft.storageConditions.trim();
  const baseStorage = baseline.storageConditions.trim();
  if (storage !== baseStorage) {
    patch.storage_conditions = storage || null;
  }

  const photosChanged =
    photoUrls.length !== baselinePhotoUrls.length
    || photoUrls.some((url, index) => url !== baselinePhotoUrls[index]);
  if (photosChanged) {
    patch.photos = photoUrls.map((url, sort_order) => ({ url, sort_order }));
  }

  return patch;
}
