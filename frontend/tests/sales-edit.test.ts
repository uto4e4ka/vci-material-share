import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ApiError } from '../src/api/client.ts';
import { cancelSale, getSale, parseSaleDetail, updateSale } from '../src/api/salesEdit.ts';
import { buildLotPatch, CANCEL_DEALS, draftFromSale, EDIT_DEALS, lotActions, saleError } from '../src/sales/lotEdit.ts';

const personal = { userId: 'user-1', organizationId: null };
const organization = { ...personal, organizationId: 'org-1' };
const orgOwner = { owner_user_id: null, owner_org_id: 'org-1' };
const id = 'lot/1';

function dto(overrides: Record<string, unknown> = {}) {
  return {
    id,
    kind: 'SELL',
    sale_type: 'LOT',
    status: 'ACTIVE',
    owner_user_id: personal.userId,
    owner_org_id: null,
    created_by: personal.userId,
    created_at: '2026-11-20T12:00:00Z',
    updated_at: '2026-11-20T12:00:00Z',
    pickup_available: true,
    delivery_available: false,
    has_deals: true,
    has_active_deals: false,
    items: [{
      id: 'request-item-1',
      warehouse_item_id: 'warehouse-item-1',
      title: 'Кирпич',
      quantity: '20.5',
      free_quantity: 0,
      unit: 'PCS',
      price_per_unit: '350.00',
      min_quantity: '5',
      site_id: 'site-1',
      site_name: 'Склад «Южный»',
    }],
    ...overrides,
  };
}

async function withFetch(impl: typeof fetch, run: () => Promise<void>) {
  const original = globalThis.fetch;
  globalThis.fetch = impl;
  try {
    await run();
  } finally {
    globalThis.fetch = original;
  }
}

test('GET reads sale detail, normalizes enums, and uses the active context', async () => {
  const controller = new AbortController();
  await withFetch(async (input, init) => {
    assert.equal(input, '/api/v1/requests/lot%2F1');
    assert.equal(init?.method ?? 'GET', 'GET');
    assert.equal(init?.signal, controller.signal);
    assert.equal(init?.credentials, 'include');
    const headers = new Headers(init?.headers);
    assert.equal(headers.get('X-Organization-Id'), organization.organizationId);
    assert.equal(headers.has('Authorization'), false);
    return Response.json(dto(orgOwner));
  }, async () => {
    const sale = await getSale(id, organization, controller.signal);
    assert.equal(sale.status, 'active');
    assert.equal(sale.sale_type, 'lot');
    assert.equal(sale.pickup_available, true);
    assert.equal(sale.delivery_available, false);
    assert.equal(sale.has_deals, true);
    assert.equal(sale.has_active_deals, false);
    assert.deepEqual(sale.items[0], {
      id: 'request-item-1', warehouse_item_id: 'warehouse-item-1', title: 'Кирпич',
      quantity: 20.5, free_quantity: 0, unit: 'pcs', price_per_unit: 350,
      min_quantity: 5, site_name: 'Склад «Южный»',
    });
  });
  assert.equal(parseSaleDetail(dto({ status: 'blocked', sale_type: 'REMOVAL' }), personal).sale_type, 'removal');
  for (const [value, context] of [
    [dto({ owner_user_id: 'another-user' }), personal],
    [dto(orgOwner), personal],
    [dto(), organization],
    [dto({ ...orgOwner, owner_org_id: 'another-org' }), organization],
  ] as const) {
    assert.throws(() => parseSaleDetail(value, context), { status: 403 });
  }
  assert.throws(() => parseSaleDetail(dto({ pickup_available: 'true' }), personal));
});

test('PATCH sends a bare array with request item IDs and only the editable fields', async () => {
  const sale = parseSaleDetail(dto(), personal);
  const draft = draftFromSale(sale);
  draft[sale.items[0].id] = { price_per_unit: '350,25', min_quantity: '20.5' };
  const patch = buildLotPatch(sale, draft);
  assert.ok(patch.body);
  const items = patch.body.map((row) => ({ ...dto(), ...row, warehouse_item_id: 'never-send' }));
  await withFetch(async (input, init) => {
    assert.equal(input, '/api/v1/requests/lot%2F1');
    assert.equal(init?.method, 'PATCH');
    const headers = new Headers(init?.headers);
    assert.equal(headers.has('X-Organization-Id'), false);
    assert.equal(headers.get('Content-Type'), 'application/json');
    assert.deepEqual(JSON.parse(String(init?.body)), [
      { id: 'request-item-1', price_per_unit: 350.25, min_quantity: 20.5 },
    ]);
    return Response.json(dto({ items: [{ ...dto().items[0], ...patch.body?.[0] }] }));
  }, async () => {
    const updated = await updateSale(id, personal, items);
    assert.equal(updated.items[0].price_per_unit, 350.25);
    assert.equal(updated.items[0].min_quantity, 20.5);
  });
});

test('invalid edit fields prevent building a PATCH body', () => {
  const sale = parseSaleDetail(dto(), personal);
  for (const [price, minimum] of [['0', '0'], ['Infinity', '20,51'], ['1.2.3', '-1'], ['0x10', '']]) {
    const patch = buildLotPatch(sale, { 'request-item-1': { price_per_unit: price, min_quantity: minimum } });
    assert.equal(patch.body, null);
    assert.ok(patch.errors['request-item-1'].price_per_unit);
    assert.ok(patch.errors['request-item-1'].min_quantity);
  }
});

test('POST cancel has no body or Authorization and sends the org header only for organizations', async () => {
  for (const context of [personal, organization]) {
    await withFetch(async (input, init) => {
      assert.equal(input, '/api/v1/requests/lot%2F1/cancel');
      assert.equal(init?.method, 'POST');
      assert.equal(init?.body, undefined);
      assert.equal(init?.credentials, 'include');
      const headers = new Headers(init?.headers);
      assert.equal(headers.get('X-Organization-Id'), context.organizationId);
      assert.equal(headers.has('Authorization'), false);
      return Response.json(dto({ ...(context.organizationId ? orgOwner : {}), status: 'cancelled' }));
    }, async () => {
      assert.equal((await cancelSale(id, context)).status, 'cancelled');
    });
  }
});

test('edit and cancellation locks depend on their respective deal flags', () => {
  const sale = parseSaleDetail(dto(), personal);
  assert.deepEqual(lotActions(sale, true), { visible: true, editReason: EDIT_DEALS, cancelReason: undefined });
  assert.deepEqual(lotActions({ ...sale, has_deals: false, has_active_deals: true }, true), {
    visible: true, editReason: undefined, cancelReason: CANCEL_DEALS,
  });
  assert.equal(lotActions({ ...sale, has_active_deals: true }, true).cancelReason, CANCEL_DEALS);
  assert.equal(lotActions(sale, false).visible, false);
  for (const status of ['fulfilled', 'cancelled', 'blocked'] as const) {
    assert.equal(lotActions({ ...sale, status }, true).visible, false);
  }
});

test('HTTP errors propagate through the API and map to card states and action-specific messages', async () => {
  for (const [status, state, message] of [
    [400, 'error', 'Проверьте цену'],
    [401, 'unauthorized', undefined],
    [403, 'forbidden', 'Нет доступа'],
    [404, 'notFound', 'Лот не найден'],
    [409, 'error', EDIT_DEALS],
  ] as const) {
    await withFetch(async () => Response.json({ message: 'Проверьте цену' }, { status }), async () => {
      await assert.rejects(updateSale(id, personal, []), (error) => {
        assert.ok(error instanceof ApiError);
        assert.equal(error.status, status);
        assert.deepEqual(saleError(error, 'save'), message ? { state, message } : { state });
        if (status === 409) assert.deepEqual(saleError(error, 'cancel'), { state: 'error', message: CANCEL_DEALS });
        return true;
      });
    });
  }
  assert.deepEqual(saleError(new TypeError('Network error'), 'load'), { state: 'error', message: 'Не удалось загрузить лот' });
});

test('AbortController cancels a GET, PATCH or POST without a visible error', async () => {
  await withFetch(async (_input, init) => new Promise((_resolve, reject) => {
    init?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
  }), async () => {
    for (const request of [getSale, cancelSale, (id: string, context: typeof personal, signal: AbortSignal) =>
      updateSale(id, context, [], signal)]) {
      const controller = new AbortController();
      const pending = request(id, personal, controller.signal);
      controller.abort();
      await assert.rejects(pending, (error) => {
        assert.deepEqual(saleError(error, 'load'), { state: 'aborted' });
        return true;
      });
    }
  });
});
