import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadCategories, loadGuestCategories } from '../src/api/categories.ts';
import { ApiError } from '../src/api/client.ts';
import { initialFilters, offerPath, orderAmount, orderRestriction, pickupMethods, type Offer } from '../src/market/offers.ts';

test('По умолчанию поиск в пределах 20 км, параметры пустых фильтров отсутствуют', () => {
  const url = new URL(offerPath(initialFilters), 'https://example.test');
  assert.equal(url.pathname, '/offers');
  assert.equal(url.searchParams.get('radius_km'), '20');
  assert.equal(url.searchParams.get('sort'), 'distance');
  assert.equal(url.searchParams.has('category_id'), false);
  assert.equal(url.searchParams.has('q'), false);
});

test('Поиск сохраняет координаты, кодирует запрос и не подменяет сортировку', () => {
  const path = offerPath({ center: { lat: 0, lon: -10 }, radius: 100, category: '5',
    q: ' Цемент & песок  ', saleType: 'removal', sort: 'price_desc' });
  assert.deepEqual(Object.fromEntries(new URL(path, 'https://example.test').searchParams), {
    lat: '0', lon: '-10', radius_km: '100', category_id: '5', q: 'Цемент & песок', sale_type: 'removal', sort: 'price_desc',
  });
  assert.ok(offerPath({ ...initialFilters, radius: 1 }));
  for (const radius of [0, 1.5, 101, NaN]) assert.throws(() => offerPath({ ...initialFilters, radius }));
  assert.throws(() => offerPath({ ...initialFilters, center: { lat: 91, lon: 0 } }));
});

test('Флаги продавца определяют доступные способы получения', () => {
  assert.deepEqual(pickupMethods({ pickup_available: false, delivery_available: true }), ['seller_delivery']);
  assert.deepEqual(pickupMethods({ pickup_available: true, delivery_available: false }), ['self_pickup', 'platform_logistics']);
  assert.deepEqual(pickupMethods({ pickup_available: false, delivery_available: false }), []);
});

test('Самосделка и недостаточный остаток запрещены, обе границы партии допустимы', () => {
  const offer = { is_own: false, min_quantity: 0.5, free_quantity: 2, pickup_available: true } as Offer;
  assert.ok(orderRestriction({ ...offer, is_own: true }));
  assert.ok(orderRestriction({ ...offer, free_quantity: 0.4 }));
  assert.equal(orderRestriction(offer), '');
  assert.equal(orderAmount('0,5', offer), 0.5);
  assert.equal(orderAmount('2', offer), 2);
  assert.equal(orderAmount('2.01', offer), null);
  assert.equal(orderAmount('0.49', offer), null);
});

test('На сервере без общего справочника при загрузке листьев сохраняются контекст и cookie', async t => {
  const calls: string[] = [];
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    calls.push(url);
    assert.equal(new Headers(init.headers).get('X-Organization-Id'), 'org');
    assert.equal(init.credentials, 'include');
    return url.endsWith('/leaves') ? Response.json([{ id: '2', name: 'Песок', slug: 'sand', parent_id: '1' }])
      : new Response(null, { status: 404 });
  });
  const result = await loadCategories('/categories', new AbortController().signal, 'org');
  assert.deepEqual(result, [{ id: 2, name: 'Песок', slug: 'sand', parent_id: 1 }]);
  assert.deepEqual(calls, ['/api/v1/categories', '/api/v1/categories/leaves']);
});

test('Отказ в доступе к справочнику гостю не маскирует истечение сессии пользователя', async t => {
  t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 401 }));
  const signal = new AbortController().signal;
  assert.deepEqual(await loadGuestCategories('/categories', signal), []);
  await assert.rejects(loadCategories('/categories', signal, null), error => error instanceof ApiError && error.status === 401);
});
