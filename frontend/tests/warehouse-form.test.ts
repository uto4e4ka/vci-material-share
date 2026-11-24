import assert from 'node:assert/strict';
import { test } from 'node:test';
import { categoryLeaves, getCategoryLeaves } from '../src/api/categories.ts';
import { ApiError } from '../src/api/client.ts';
import { createWarehouseItem } from '../src/api/warehouse.ts';
import {
  buildCreateRequest,
  emptyItemDraft,
  parseCreateErrors,
  photoProblem,
  validateItemDraft,
  weightPerUnitKg,
  type ItemDraft,
} from '../src/warehouse/itemDraft.ts';

const photo = { name: 'cover.jpg', type: 'image/jpeg', size: 1024 };
const options = { activeSiteIds: ['site-1'], categoryIds: [7] };

function validDraft(): ItemDraft {
  return {
    ...emptyItemDraft(),
    title: 'Учебный кирпич',
    categoryId: '7',
    condition: 'used',
    quantity: '1,25',
    unit: 'pcs',
    lengthCm: '25',
    widthCm: '12',
    heightCm: '7',
    totalWeightKg: '2,5',
    volumeM3: '0,004',
    siteId: 'site-1',
  };
}

test('weight per unit is total divided by quantity with 3 decimals', () => {
  assert.equal(weightPerUnitKg('2,5', '1,25'), 2);
  assert.equal(weightPerUnitKg('1', '3'), 0.333);
  assert.equal(weightPerUnitKg('0', '1'), null);
});

test('validation uses the warehouse copy and blocks the request', () => {
  const errors = validateItemDraft(emptyItemDraft(), [], { activeSiteIds: ['site-1'], categoryIds: [7] });
  assert.equal(errors.title, 'Введите название');
  assert.equal(errors.categoryId, 'Выберите конечную категорию');
  assert.equal(errors.condition, 'Выберите состояние');
  assert.equal(errors.quantity, 'Укажите количество больше 0');
  assert.equal(errors.unit, 'Выберите единицу');
  assert.equal(errors.dimensions, 'Укажите габариты больше 0');
  assert.equal(errors.totalWeightKg, 'Укажите вес больше 0');
  assert.equal(errors.volumeM3, 'Укажите объём больше 0');
  assert.equal(errors.siteId, 'Выберите площадку');
  assert.equal(errors.photos, 'Загрузите от 1 до 5 фото');
  assert.throws(() => buildCreateRequest(emptyItemDraft(), []));
});

test('a foreign site and a bad photo are rejected', () => {
  const errors = validateItemDraft(
    { ...validDraft(), siteId: 'other-site' },
    [{ name: 'scan.gif', type: 'image/gif', size: 100 }],
    options,
  );
  assert.equal(errors.siteId, 'Выберите активную площадку');
  assert.equal(errors.photos, 'Допустимы JPG, PNG, WEBP до 10 МБ');
  assert.equal(photoProblem(Array.from({ length: 6 }, () => photo)), 'Загрузите от 1 до 5 фото');
});

test('create payload keeps weight per unit, cover order and leaves owner fields out', () => {
  const request = buildCreateRequest(validDraft(), ['/photos/cover.jpg']);
  assert.equal(request.quantity, 1.25);
  assert.equal(request.weight_per_unit_kg, 2);
  assert.deepEqual(request.photos, [{ url: '/photos/cover.jpg', sort_order: 0 }]);
  assert.equal(request.loading_required, false);
  const keys = Object.keys(request);
  for (const key of ['owner_user_id', 'owner_org_id', 'created_by', 'deleted_at', 'is_active', 'total_weight_kg']) {
    assert.equal(keys.includes(key), false);
  }
  assert.throws(() => buildCreateRequest(validDraft(), []));
});

test('category leaves normalize numeric and string IDs and reject invalid IDs', () => {
  assert.deepEqual(categoryLeaves([]), []);
  const row = { id: 7, name: 'Кирпич', parent_id: null, slug: 'brick' };
  assert.deepEqual(categoryLeaves([row, { ...row, id: '7', parent_id: '2' }, { ...row, parent_id: 2 }]), [
    row, { ...row, parent_id: 2 }, { ...row, parent_id: 2 },
  ]);
  for (const invalid of ['abc', '', '-1', '1.5', -1, 1.5]) {
    assert.throws(() => categoryLeaves([{ ...row, id: invalid }]));
    assert.throws(() => categoryLeaves([{ ...row, parent_id: invalid }]));
  }
});

const cover = new File(['cover contents'], 'cover.jpg', { type: 'image/jpeg' });
const back = new File(['back contents'], 'back.png', { type: 'image/png' });

test('category lookup and both POST endpoints use the same context; uploads get a multipart boundary', async (t) => {
  const calls: Request[] = [];
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    const request = new Request(new URL(url, 'https://example.test'), init);
    calls.push(request);
    if (url.endsWith('/leaves')) return Response.json([]);
    if (url.endsWith('/photos')) return Response.json({ url: `/uploaded/photo-${calls.length}` }, { status: 201 });
    return Response.json({ id: 'item-1' }, { status: 201 });
  });

  for (const organizationId of [null, 'org-1']) {
    calls.length = 0;
    const { signal } = new AbortController();
    await getCategoryLeaves(signal, organizationId);
    await createWarehouseItem(validDraft(), [cover, back], organizationId, signal);
    assert.deepEqual(calls.map((request) => [request.method, new URL(request.url).pathname]), [
      ['GET', '/api/v1/categories/leaves'], ['POST', '/api/v1/warehouse/photos'],
      ['POST', '/api/v1/warehouse/photos'], ['POST', '/api/v1/warehouse/items'],
    ]);
    for (const request of calls) {
      assert.equal(request.credentials, 'include');
      assert.equal(request.headers.get('X-Organization-Id'), organizationId);
    }
    for (const [index, selected] of [cover, back].entries()) {
      const request = calls[index + 1];
      assert.match(request.headers.get('Content-Type') ?? '', /^multipart\/form-data; boundary=.+$/);
      const data = await request.formData();
      assert.deepEqual([...data.keys()], ['file']);
      const file = data.get('file');
      assert.ok(file instanceof File);
      assert.equal(file.name, selected.name);
      assert.equal(file.type, selected.type);
      assert.equal(await file.text(), await selected.text());
    }
    assert.equal(calls[3].headers.get('Content-Type'), 'application/json');
    assert.deepEqual(await calls[3].json(), buildCreateRequest(validDraft(), ['/uploaded/photo-2', '/uploaded/photo-3']));
  }
});

test('empty photo selection and cancellation never send a POST', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', () => assert.fail('unexpected request'));
  const controller = new AbortController();
  await assert.rejects(createWarehouseItem(validDraft(), [], null, controller.signal), { status: 400 });
  controller.abort();
  await assert.rejects(createWarehouseItem(validDraft(), [cover], null, controller.signal), { name: 'AbortError' });
  assert.equal(fetch.mock.callCount(), 0);
});

test('cancelling during upload prevents the remaining requests', async (t) => {
  const controller = new AbortController();
  const fetch = t.mock.method(globalThis, 'fetch', async (_url: string, init: RequestInit) => {
    assert.equal(init.signal, controller.signal);
    controller.abort();
    return Response.json({ url: '/uploads/cover' }, { status: 201 });
  });
  await assert.rejects(createWarehouseItem(validDraft(), [cover, back], null, controller.signal), { name: 'AbortError' });
  assert.equal(fetch.mock.callCount(), 1);
});

test('retry after a partial upload starts over and uses only the new URLs', async (t) => {
  const uploaded: string[] = [];
  let created: unknown;
  t.mock.method(globalThis, 'fetch', async (url: string, { body }: RequestInit) => {
    if (url.endsWith('/photos')) {
      assert.ok(body instanceof FormData);
      const file = body.get('file');
      assert.ok(file instanceof File);
      uploaded.push(file.name);
      if (uploaded.length === 2) return new Response(null, { status: 503 });
      return Response.json({ url: `/uploads/${uploaded.length}` }, { status: 201 });
    }
    assert.equal(typeof body, 'string');
    created = JSON.parse(String(body));
    return Response.json({ id: 'item-1' }, { status: 201 });
  });
  const save = () => createWarehouseItem(validDraft(), [cover, back], null, new AbortController().signal);
  await assert.rejects(save(), { status: 503 });
  assert.equal(created, undefined);
  await save();
  assert.deepEqual(uploaded, [cover.name, back.name, cover.name, back.name]);
  assert.deepEqual(created, buildCreateRequest(validDraft(), ['/uploads/3', '/uploads/4']));
});

test('400 validation errors use the corresponding form fields', () => {
  assert.deepEqual(parseCreateErrors({ fields: {
    categoryId: 'Категория обязательна',
    site_id: 'Площадка обязательна',
    lengthCm: 'Укажите длину',
    width_cm: 'Укажите ширину',
    weight_per_unit_kg: 'Укажите вес',
    'photos[0].url': 'Некорректный URL',
  } }).fields, {
    categoryId: 'Категория обязательна', siteId: 'Площадка обязательна',
    dimensions: 'Укажите длину. Укажите ширину', totalWeightKg: 'Укажите вес', photos: 'Некорректный URL',
  });
  for (const message of ['Файл фото не найден', 'Загрузите от 1 до 5 фото']) {
    assert.deepEqual(parseCreateErrors({ message }).fields, { photos: message });
  }
  assert.deepEqual(parseCreateErrors({ message: 'Выберите активную площадку' }).fields, { siteId: 'Выберите активную площадку' });
  assert.equal(parseCreateErrors({ message: 'Проверьте данные' }).message, 'Проверьте данные');
});

test('a 400 from photo upload is shown on the photo field and stops creation', async (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ message: 'Файл фото не найден' }, { status: 400 }));
  await assert.rejects(createWarehouseItem(validDraft(), [cover], null, new AbortController().signal), (error) => {
    assert.ok(error instanceof ApiError);
    assert.equal(error.status, 400);
    assert.deepEqual(parseCreateErrors(error.body).fields, { photos: 'Файл фото не найден' });
    return true;
  });
  assert.equal(fetch.mock.callCount(), 1);
});
