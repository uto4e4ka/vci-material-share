import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  EDIT_ACTIVE_DEALS,
  editRestriction,
  getWarehouseItem,
  updateWarehouseItem,
  uploadWarehousePhoto,
  warehouseFieldErrors,
  warehouseItemDetail,
} from '../src/api/warehouse.ts';
import {
  buildUpdateRequest,
  draftFromWarehouseItem,
  isEditDraftDirty,
  validateEditItemDraft,
  type EditablePhoto,
} from '../src/warehouse/itemDraft.ts';

function sampleServerItem(overrides: Record<string, unknown> = {}) {
  return {
    id: 'item-1',
    owner_user_id: 'user-1',
    owner_org_id: null,
    created_by: 'user-1',
    category_id: 7,
    category_name: 'Кирпич',
    side_id: 'site-inactive',
    site_name: 'Старый склад',
    site_is_active: false,
    title: 'Кирпич М150',
    description: 'Остаток со стройки',
    condition: 'USED',
    quantity: 2,
    unit: 'PALLET',
    length_cm: 120,
    width_cm: 80,
    height_cm: 100,
    weight_per_unit_kg: 1.5,
    volume_per_unit_m3: 0.96,
    storage_conditions: 'Под навесом',
    loading_required: true,
    unloading_required: false,
    photos: [
      { id: 'p2', url: 'https://cdn.example/2.jpg', sort_order: 1 },
      { id: 'p1', url: 'https://cdn.example/1.jpg', sort_order: 0 },
    ],
    deleted_at: null,
    created_at: '2026-11-20T10:00:00Z',
    updated_at: '2026-11-20T10:00:00Z',
    ui_status: 'FREE',
    ui_status_label: 'Свободна',
    has_active_sell: false,
    has_active_deals: false,
    can_edit: true,
    can_delete: true,
    ...overrides,
  };
}

test('warehouseItemDetail parses backend DTO with side_id typo, uppercase enums, and sorts photos by sort_order', () => {
  const detail = warehouseItemDetail(sampleServerItem());
  assert.equal(detail.site_id, 'site-inactive');
  assert.equal(detail.site_is_active, false);
  assert.equal(detail.condition, 'used');
  assert.equal(detail.unit, 'pallet');
  assert.deepEqual(
    detail.photos.map((photo) => photo.url),
    ['https://cdn.example/1.jpg', 'https://cdn.example/2.jpg'],
  );
  assert.equal(detail.can_edit, true);
});

test('draftFromWarehouseItem pre-fills total weight and edit dirty tracking works', () => {
  const detail = warehouseItemDetail(sampleServerItem());
  const baseline = draftFromWarehouseItem(detail);
  assert.equal(baseline.title, 'Кирпич М150');
  assert.equal(baseline.totalWeightKg, '3');
  assert.equal(baseline.siteId, 'site-inactive');
  const existingPhotos: EditablePhoto[] = detail.photos.map((photo) => ({ kind: 'existing', url: photo.url }));
  const baselineUrls = detail.photos.map((photo) => photo.url);

  assert.equal(isEditDraftDirty(baseline, baseline, existingPhotos, baselineUrls), false);
  assert.equal(isEditDraftDirty({ ...baseline, title: 'Кирпич М200' }, baseline, existingPhotos, baselineUrls), true);
  assert.equal(isEditDraftDirty(baseline, baseline, [existingPhotos[0]], baselineUrls), true);
});

test('buildUpdateRequest omits owner fields, sends null when optional text is cleared, and sends photos only when changed', () => {
  const detail = warehouseItemDetail(sampleServerItem());
  const baseline = draftFromWarehouseItem(detail);
  const baseUrls = detail.photos.map((photo) => photo.url);

  const unchangedPhotosPatch = buildUpdateRequest(
    { ...baseline, title: 'Кирпич М200', description: '', siteId: 'site-active-2' },
    baseline,
    baseUrls,
    baseUrls,
  );
  assert.equal(unchangedPhotosPatch.title, 'Кирпич М200');
  assert.equal(unchangedPhotosPatch.description, null);
  assert.equal(unchangedPhotosPatch.site_id, 'site-active-2');
  assert.equal('storage_conditions' in unchangedPhotosPatch, false);
  assert.equal('photos' in unchangedPhotosPatch, false);
  for (const forbidden of ['owner_user_id', 'owner_org_id', 'created_by', 'deleted_at', 'is_active', 'total_weight_kg']) {
    assert.equal(forbidden in unchangedPhotosPatch, false);
  }

  const changedPhotosPatch = buildUpdateRequest(
    baseline,
    baseline,
    ['https://cdn.example/1.jpg', 'https://cdn.example/new.jpg'],
    baseUrls,
  );
  assert.deepEqual(changedPhotosPatch.photos, [
    { url: 'https://cdn.example/1.jpg', sort_order: 0 },
    { url: 'https://cdn.example/new.jpg', sort_order: 1 },
  ]);
});

test('validateEditItemDraft allows keeping current inactive site but rejects unlisted sites and 0 photos', () => {
  const detail = warehouseItemDetail(sampleServerItem());
  const draft = draftFromWarehouseItem(detail);
  const existing: EditablePhoto[] = [{ kind: 'existing', url: 'https://cdn.example/1.jpg' }];

  assert.deepEqual(
    validateEditItemDraft(draft, existing, { selectableSiteIds: ['site-inactive', 'site-active'], categoryIds: [7] }),
    {},
  );

  const badSite = validateEditItemDraft(
    { ...draft, siteId: 'other-inactive' },
    [],
    { selectableSiteIds: ['site-inactive', 'site-active'], categoryIds: [7] },
  );
  assert.equal(badSite.siteId, 'Выберите активную площадку');
  assert.equal(badSite.photos, 'Загрузите от 1 до 5 фото');
});

test('editRestriction locks editing on active deals or can_edit=false', () => {
  assert.equal(editRestriction({ can_edit: true, has_active_deals: false }), null);
  assert.equal(editRestriction({ can_edit: false, has_active_deals: true }), EDIT_ACTIVE_DEALS);
  assert.equal(editRestriction({ can_edit: false, has_active_deals: false }), 'Редактирование позиции недоступно');
});

test('warehouseFieldErrors maps validation fields and photo/site messages', () => {
  assert.deepEqual(
    warehouseFieldErrors({
      error: 'VALIDATION_ERROR',
      fields: { title: 'title не может быть пустым', lengthCm: 'length_cm должен быть больше 0' },
    }),
    { title: 'title не может быть пустым', dimensions: 'length_cm должен быть больше 0' },
  );
  assert.deepEqual(
    warehouseFieldErrors({ message: 'Файл фото не найден' }),
    { photos: 'Файл фото не найден' },
  );
});

test('getWarehouseItem and updateWarehouseItem send X-Organization-Id only in organization context', async () => {
  const calls: { url: string; method: string; headers: Headers; body?: string }[] = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    calls.push({
      url: String(input),
      method: init?.method ?? 'GET',
      headers: new Headers(init?.headers),
      body: typeof init?.body === 'string' ? init.body : undefined,
    });
    return new Response(JSON.stringify(sampleServerItem()), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }) as typeof fetch;

  try {
    await getWarehouseItem('item-1', null);
    await updateWarehouseItem('item-1', { title: 'Новое название', site_id: 'site-2' }, 'org-42');
    assert.equal(calls[0].url, '/api/v1/warehouse/items/item-1');
    assert.equal(calls[0].headers.has('X-Organization-Id'), false);
    assert.equal(calls[1].method, 'PATCH');
    assert.equal(calls[1].headers.get('X-Organization-Id'), 'org-42');
    assert.deepEqual(JSON.parse(calls[1].body ?? '{}'), { title: 'Новое название', site_id: 'site-2' });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('uploadWarehousePhoto sends FormData without forcing application/json Content-Type', async () => {
  const originalFetch = globalThis.fetch;
  let capturedHeaders: Headers | null = null;
  let capturedIsFormData = false;
  globalThis.fetch = (async (_input: string | URL | Request, init?: RequestInit) => {
    capturedHeaders = new Headers(init?.headers);
    capturedIsFormData = init?.body instanceof FormData;
    return new Response(JSON.stringify({ url: 'https://cdn.example/uploaded.jpg' }), {
      status: 201,
      headers: { 'Content-Type': 'application/json' },
    });
  }) as typeof fetch;

  try {
    const file = new File(['abc'], 'photo.jpg', { type: 'image/jpeg' });
    const url = await uploadWarehousePhoto(file, 'org-7');
    assert.equal(url, 'https://cdn.example/uploaded.jpg');
    assert.equal(capturedIsFormData, true);
    assert.equal(capturedHeaders!.has('Content-Type'), false);
    assert.equal(capturedHeaders!.get('X-Organization-Id'), 'org-7');
  } finally {
    globalThis.fetch = originalFetch;
  }
});
