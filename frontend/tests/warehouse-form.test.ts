import assert from 'node:assert/strict';
import { test } from 'node:test';
import { categoryLeaves } from '../src/api/categories.ts';
import {
  buildCreateRequest,
  emptyItemDraft,
  mockPhotoUrls,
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
  const request = buildCreateRequest(validDraft(), mockPhotoUrls(1));
  assert.equal(request.quantity, 1.25);
  assert.equal(request.weight_per_unit_kg, 2);
  assert.deepEqual(request.photos, [{ url: 'mock-photo-0', sort_order: 0 }]);
  assert.equal(request.loading_required, false);
  const keys = Object.keys(request);
  for (const key of ['owner_user_id', 'owner_org_id', 'created_by', 'deleted_at', 'is_active', 'total_weight_kg']) {
    assert.equal(keys.includes(key), false);
  }
});

test('category leaves accept an empty catalog, numeric or digit-string ids, and reject a broken row', () => {
  assert.deepEqual(categoryLeaves([]), []);
  assert.deepEqual(categoryLeaves([{ id: 7, name: 'Кирпич', parent_id: null, slug: 'brick' }]), [
    { id: 7, name: 'Кирпич', parent_id: null, slug: 'brick' },
  ]);
  assert.deepEqual(categoryLeaves([{ id: '7', name: 'Кирпич', parent_id: '2', slug: 'brick' }]), [
    { id: 7, name: 'Кирпич', parent_id: 2, slug: 'brick' },
  ]);
  assert.throws(() => categoryLeaves([{ id: 'abc', name: 'Кирпич', parent_id: null, slug: 'brick' }]));
});
