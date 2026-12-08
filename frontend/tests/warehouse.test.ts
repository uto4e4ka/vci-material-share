import assert from 'node:assert/strict';
import { test } from 'node:test';
import { warehouseItems, warehouseWithSites } from '../src/api/warehouse.ts';
import { loadMockWarehouse, mockWarehouse } from '../src/data/mockWarehouse.ts';

const personal = { userId: 'fictional-user', organizationId: null };
test('mock snapshots isolate personal, organizations and different users', () => {
  const snapshots = [personal, { ...personal, userId: 'other-user' }, { ...personal, organizationId: 'org-a' }, { ...personal, organizationId: 'org-b' }].map((context) => ({ context, snapshot: mockWarehouse(context) }));
  const ids = new Set<string>();
  for (const { context, snapshot } of snapshots) {
    for (const item of snapshot.items) {
      assert.equal(item.owner_user_id, context.organizationId ? null : context.userId);
      assert.equal(item.owner_org_id, context.organizationId);
      assert.ok(!ids.has(item.id)); ids.add(item.id);
      assert.ok(item.category_name && item.site_name && item.ui_status_label);
    }
  }
});
test('supplied labels cover all three statuses; decimal quantity is preserved', () => {
  const { items } = mockWarehouse(personal);
  const labels = items.map((item) => item.ui_status_label);
  assert.ok(labels.includes('свободна'));
  assert.ok(labels.includes('в лоте'));
  assert.ok(labels.includes('в заявке на вывоз'));
  assert.equal(items.filter((item) => item.ui_status_label === 'свободна').length, 3);
  assert.equal(items.find((item) => item.ui_status_label === 'в заявке на вывоз')?.quantity, 1.25);
});
test('live list uses server columns and ui_status_label, and drops a deleted row', () => {
  const snapshot = warehouseItems([{
    id: 'item-1', title: 'Кирпич', category_name: 'Кирпич', quantity: 1.25, unit: 'PCS',
    length_cm: 25, width_cm: 12, height_cm: 7, site_name: 'Склад', ui_status_label: 'свободна',
    owner_user_id: 'user-1', owner_org_id: null,
  }, {
    id: 'gone', title: 'Скрытая', category_name: 'Кирпич', quantity: 1, unit: 'kg',
    length_cm: 1, width_cm: 1, height_cm: 1, site_name: 'Склад', ui_status_label: 'в лоте',
    deleted_at: '2026-11-01T00:00:00Z',
  }]);
  assert.equal(snapshot.items.length, 1);
  assert.equal(snapshot.items[0].unit, 'pcs');
  assert.equal(snapshot.items[0].ui_status_label, 'свободна');
  assert.equal(snapshot.items[0].quantity, 1.25);
  assert.equal(snapshot.has_active_sites, true);
});

test('an empty array does not claim that active sites exist', () => {
  assert.deepEqual(warehouseItems([]), { items: [], has_active_sites: false });
});

test('has_active_sites is taken only when the response includes it', () => {
  assert.equal(warehouseItems({ items: [], has_active_sites: false }).has_active_sites, false);
});

test('an empty warehouse with an active site does not offer to create one', () => {
  assert.equal(warehouseWithSites([], [{ is_active: true }, { is_active: false }]).has_active_sites, true);
});

test('an empty warehouse without an active site offers to create one', () => {
  assert.equal(warehouseWithSites([], []).has_active_sites, false);
  assert.equal(warehouseWithSites([], [{ is_active: false }]).has_active_sites, false);
});

test('a named has_active_sites flag is not replaced by the site list', () => {
  assert.equal(warehouseWithSites({ items: [], has_active_sites: false }, [{ is_active: true }]).has_active_sites, false);
});

test('a context change can cancel the pending mock load', async () => {
  const controller = new AbortController();
  const pending = loadMockWarehouse(personal, controller.signal);
  controller.abort();
  await assert.rejects(pending, { name: 'AbortError' });
});
