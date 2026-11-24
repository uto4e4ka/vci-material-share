import test from 'node:test';
import assert from 'node:assert/strict';
import { deleteRestriction, deleteWarehouseItem, ACTIVE_DEALS, ACTIVE_SELL } from '../src/api/warehouse.ts';
import { ApiError } from '../src/api/client.ts';

test('business restrictions are explicit and fail closed', () => {
  const item = { id: 'item', title: 'Учебный материал', can_delete: true, has_active_sell: false, has_active_deals: false };
  assert.equal(deleteRestriction(item), null);
  assert.equal(deleteRestriction({ ...item, has_active_sell: true }), ACTIVE_SELL);
  assert.equal(deleteRestriction({ ...item, has_active_deals: true }), ACTIVE_DEALS);
  assert.equal(deleteRestriction({ ...item, has_active_sell: true, has_active_deals: true }), ACTIVE_DEALS);
  assert.ok(deleteRestriction({ ...item, can_delete: false }));
});
test('DELETE has no body or owner, uses cookie auth and isolates organization context', async () => {
  const original = globalThis.fetch;
  const calls: { url: string; init?: RequestInit }[] = [];
  globalThis.fetch = async (url, init) => { calls.push({ url: String(url), init }); return new Response(JSON.stringify({ id: 'item', deleted_at: '2026-11-21T00:00:00Z' }), { status: 200 }); };
  try {
    await deleteWarehouseItem('item/unsafe', null);
    await deleteWarehouseItem('item', 'org-test');
    assert.equal(calls[0].url, '/api/v1/warehouse/items/item%2Funsafe');
    for (const c of calls) { assert.equal(c.init?.method, 'DELETE'); assert.equal(c.init?.body, undefined); assert.equal(c.init?.credentials, 'include'); }
    assert.equal(new Headers(calls[0].init?.headers).has('X-Organization-Id'), false);
    assert.equal(new Headers(calls[1].init?.headers).get('X-Organization-Id'), 'org-test');
  } finally { globalThis.fetch = original; }
});
test('API preserves 401/403/404/409 for UI and never turns a conflict into success', async () => {
  const original = globalThis.fetch;
  try {
    for (const status of [401, 403, 404, 409]) {
      globalThis.fetch = async () => new Response(JSON.stringify({ message: ACTIVE_DEALS }), { status });
      await assert.rejects(deleteWarehouseItem('item', null), (e: unknown) => e instanceof ApiError && e.status === status && e.message === ACTIVE_DEALS);
    }
  } finally { globalThis.fetch = original; }
});
