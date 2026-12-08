import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ApiError } from '../src/api/client.ts';
import { createLot, getFreeWarehouseItems } from '../src/api/sales.ts';
import {
  freeWarehouseItems,
  loadMockFreeWarehouseItems,
  mockCreateLot,
} from '../src/data/mockLotCreate.ts';
import { mockWarehouse } from '../src/data/mockWarehouse.ts';
import {
  LOT_ERROR,
  assertLotBodyHasNoForbiddenFields,
  buildCreateLotBody,
  emptyLotDraft,
  isFreeWarehouseItem,
  isLotDraftDirty,
  linesFromItems,
  lotConflictMessage,
  lotErrorBanner,
  lotFieldErrors,
  validateLotDraft,
} from '../src/sales/lotDraft.ts';

const personal = { userId: 'fictional-user', organizationId: null };

test('only free warehouse items are offered to the lot wizard', () => {
  const free = freeWarehouseItems(mockWarehouse(personal));
  assert.equal(free.length, 3);
  assert.ok(free.every(isFreeWarehouseItem));
  assert.ok(free.some((item) => item.title.includes('Кирпич')));
});

test('validation texts match §6.2 before request', () => {
  const items = freeWarehouseItems(mockWarehouse(personal));
  const draft = emptyLotDraft();
  draft.selectedIds = [items[0].id];
  draft.lines = linesFromItems(items, draft.selectedIds, []);
  draft.lines[0].price_per_unit = '0';
  draft.lines[0].min_quantity = '9999';
  draft.pickup_available = false;
  draft.delivery_available = false;

  const errors = validateLotDraft(draft, new Set(items.map((item) => item.id)));
  assert.equal(errors.lines?.[items[0].id]?.price_per_unit, LOT_ERROR.price);
  assert.equal(errors.lines?.[items[0].id]?.min_quantity, LOT_ERROR.minQty);
  assert.equal(errors.pickup, LOT_ERROR.pickup);
  assert.equal(validateLotDraft(emptyLotDraft(), new Set()).items, LOT_ERROR.noItems);
});

test('lot body has kind sell, no dates and no owner fields', () => {
  const items = freeWarehouseItems(mockWarehouse(personal));
  const draft = emptyLotDraft([items[0].id]);
  draft.lines = linesFromItems(items, draft.selectedIds, []);
  draft.lines[0].price_per_unit = '28.5';
  draft.lines[0].min_quantity = '10';
  draft.pickup_available = true;
  draft.delivery_available = true;

  const body = buildCreateLotBody(draft);
  assert.equal(body.kind, 'sell');
  assert.equal(body.pickup_available, true);
  assert.equal(body.delivery_available, true);
  assert.deepEqual(body.items, [{
    warehouse_item_id: items[0].id,
    price_per_unit: 28.5,
    min_quantity: 10,
  }]);
  assert.equal('deadline_at' in body, false);
  assert.equal('desired_date' in body, false);
  assert.equal('owner_user_id' in body, false);
  assertLotBodyHasNoForbiddenFields(body as unknown as Record<string, unknown>);
});

test('removal branch cannot build a timed sell body', () => {
  const draft = emptyLotDraft();
  draft.branch = 'removal';
  assert.throws(() => buildCreateLotBody(draft), /срока|желаемой/);
});

test('dirty form detection covers selection and flags for J7', () => {
  assert.equal(isLotDraftDirty(emptyLotDraft()), false);
  assert.equal(isLotDraftDirty(emptyLotDraft(['a'])), true);
  const draft = emptyLotDraft();
  draft.pickup_available = false;
  assert.equal(isLotDraftDirty(draft), true);
});

test('mock create publishes a lot and rejects occupied items', async () => {
  const items = await loadMockFreeWarehouseItems(personal, new AbortController().signal);
  const body = {
    kind: 'sell' as const,
    pickup_available: true,
    delivery_available: false,
    items: [{ warehouse_item_id: items[0].id, price_per_unit: 10, min_quantity: 1 }],
  };
  const created = await mockCreateLot(personal, body, new AbortController().signal);
  assert.match(created.id, /lot-/);

  await assert.rejects(
    mockCreateLot(personal, {
      ...body,
      items: [{ warehouse_item_id: `${personal.userId}-mix`, price_per_unit: 10, min_quantity: 1 }],
    }, new AbortController().signal),
    (error: unknown) => error instanceof Error && error.message === LOT_ERROR.conflict,
  );
});

test('changing context can cancel free-items load', async () => {
  const controller = new AbortController();
  const pending = loadMockFreeWarehouseItems(personal, controller.signal);
  controller.abort();
  await assert.rejects(pending, { name: 'AbortError' });
});

const ownUser = { userId: 'user-1', organizationId: null };
const ownOrg = { userId: 'user-1', organizationId: 'org-1' };

function warehouseRow(patch: Record<string, unknown> = {}) {
  return {
    id: 'item-1',
    title: 'Кирпич',
    category_name: 'Кирпич',
    quantity: 12,
    unit: 'pcs',
    length_cm: 25,
    width_cm: 12,
    height_cm: 7,
    site_name: 'Склад',
    ui_status_label: 'свободна',
    owner_user_id: 'user-1',
    owner_org_id: null,
    ...patch,
  };
}

const lotBody = {
  kind: 'sell' as const,
  pickup_available: true,
  delivery_available: false,
  deadline_at: '2026-12-05T18:00:00+03:00',
  desired_date: '2026-12-01',
  desired_time: '10:00',
  owner_user_id: 'user-1',
  status: 'active',
  items: [{
    warehouse_item_id: 'item-1',
    price_per_unit: 350,
    min_quantity: 5,
    quantity: 12,
  }],
};

async function withFetch(impl: typeof fetch, run: () => Promise<void>) {
  const original = globalThis.fetch;
  globalThis.fetch = impl;
  try {
    await run();
  } finally {
    globalThis.fetch = original;
  }
}

test('free items come from the warehouse and skip positions already in a sale', async () => {
  const seen: { url: string; method: string; headers: Headers }[] = [];
  await withFetch(async (input, init) => {
    seen.push({ url: String(input), method: init?.method ?? 'GET', headers: new Headers(init?.headers) });
    return new Response(JSON.stringify([
      warehouseRow(),
      warehouseRow({ id: 'in-lot', title: 'Цемент', ui_status_label: 'в лоте' }),
      warehouseRow({ id: 'removal', title: 'Доски', ui_status_label: 'в заявке на вывоз' }),
    ]), { status: 200 });
  }, async () => {
    const items = await getFreeWarehouseItems(ownOrg, new AbortController().signal);
    assert.deepEqual(items.map((item) => item.id), ['item-1']);
  });
  assert.equal(seen.length, 1);
  assert.equal(seen[0].url, '/api/v1/warehouse/items');
  assert.equal(seen[0].method, 'GET');
  assert.equal(seen[0].headers.get('X-Organization-Id'), 'org-1');
  assert.equal(seen[0].headers.has('Authorization'), false);
});

test('POST /requests sends kind sell and omits dates, owner and status', async () => {
  const seen: { url: string; method: string; headers: Headers; credentials?: RequestCredentials; body: unknown }[] = [];
  await withFetch(async (input, init) => {
    seen.push({
      url: String(input),
      method: init?.method ?? 'GET',
      headers: new Headers(init?.headers),
      credentials: init?.credentials,
      body: JSON.parse(String(init?.body)),
    });
    return new Response(JSON.stringify({ id: 'lot-1', status: 'active' }), { status: 201 });
  }, async () => {
    const personalCreated = await createLot(ownUser, lotBody, new AbortController().signal);
    const orgCreated = await createLot(ownOrg, lotBody, new AbortController().signal);
    assert.equal(personalCreated.id, 'lot-1');
    assert.equal(orgCreated.id, 'lot-1');
  });

  assert.equal(seen[0].url, '/api/v1/requests');
  assert.equal(seen[0].method, 'POST');
  assert.equal(seen[0].credentials, 'include');
  assert.equal(seen[0].headers.has('X-Organization-Id'), false);
  assert.equal(seen[0].headers.has('Authorization'), false);
  assert.equal(seen[0].headers.get('Content-Type'), 'application/json');
  assert.deepEqual(seen[0].body, {
    kind: 'sell',
    pickup_available: true,
    delivery_available: false,
    items: [{ warehouse_item_id: 'item-1', price_per_unit: 350, min_quantity: 5 }],
  });
  assert.equal(seen[1].headers.get('X-Organization-Id'), 'org-1');
  assert.equal(JSON.stringify(seen[0].body).includes('deadline_at'), false);
  assert.equal(JSON.stringify(seen[1].body).includes('owner_user_id'), false);
});

test('an empty lot does not call POST', async () => {
  let calls = 0;
  await withFetch(async () => {
    calls += 1;
    return new Response('{}', { status: 201 });
  }, async () => {
    await assert.rejects(
      createLot(ownUser, { ...lotBody, items: [] }, new AbortController().signal),
      (error: unknown) => error instanceof ApiError && error.status === 400 && error.message === LOT_ERROR.noItems,
    );
  });
  assert.equal(calls, 0);
});

test('create keeps 401, 403 and 409 for the form', async () => {
  for (const status of [401, 403, 409]) {
    await withFetch(async () => new Response(JSON.stringify({ message: status === 409 ? LOT_ERROR.conflict : 'Нет доступа' }), { status }), async () => {
      await assert.rejects(createLot(ownUser, lotBody, new AbortController().signal), (error: unknown) => {
        assert.ok(error instanceof ApiError);
        assert.equal(error.status, status);
        return true;
      });
    });
  }
});

test('changing context aborts lot creation', async () => {
  await withFetch(async (_input, init) => new Promise((_resolve, reject) => {
    init?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
  }), async () => {
    const controller = new AbortController();
    const pending = createLot(ownUser, lotBody, controller.signal);
    controller.abort();
    await assert.rejects(pending, { name: 'AbortError' });
  });
});

test('400 texts from §6.2 land on the matching fields and 409 keeps its banner', () => {
  const lines = ['item-1', 'item-2'];
  assert.equal(lotFieldErrors({ message: LOT_ERROR.noItems }, lines).fields.items, LOT_ERROR.noItems);
  assert.equal(lotFieldErrors({ message: LOT_ERROR.unavailable }, lines).fields.items, LOT_ERROR.unavailable);
  assert.equal(lotFieldErrors({ message: LOT_ERROR.pickup }, lines).fields.pickup, LOT_ERROR.pickup);
  assert.equal(
    lotFieldErrors({ message: LOT_ERROR.price }, lines).fields.lines?.['item-1']?.price_per_unit,
    LOT_ERROR.price,
  );
  assert.equal(
    lotFieldErrors({ message: LOT_ERROR.minQty }, ['item-1']).fields.lines?.['item-1']?.min_quantity,
    LOT_ERROR.minQty,
  );
  assert.equal(
    lotFieldErrors({ fields: { 'items[0].pricePerUnit': LOT_ERROR.price } }, lines).fields.lines?.['item-1']?.price_per_unit,
    LOT_ERROR.price,
  );
  assert.equal(lotFieldErrors({ fields: { 'items[1].min_quantity': LOT_ERROR.minQty } }, lines).fields.lines?.['item-2']?.min_quantity, LOT_ERROR.minQty);
  assert.equal(lotFieldErrors({ message: LOT_ERROR.noDates }, lines).message, LOT_ERROR.noDates);
  assert.equal(lotFieldErrors({ message: 'Это поле изменить нельзя' }, lines).message, 'Это поле изменить нельзя');

  const price = lotFieldErrors({ message: LOT_ERROR.price }, lines);
  assert.equal(lotErrorBanner(LOT_ERROR.price, price), '');
  const dates = lotFieldErrors({ message: LOT_ERROR.noDates }, lines);
  assert.equal(lotErrorBanner(LOT_ERROR.noDates, dates), LOT_ERROR.noDates);
  assert.equal(lotConflictMessage(''), LOT_ERROR.conflict);
  assert.equal(lotConflictMessage(LOT_ERROR.conflict), LOT_ERROR.conflict);
});
