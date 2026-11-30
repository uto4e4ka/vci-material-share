import assert from 'node:assert/strict';
import { test } from 'node:test';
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
