import assert from 'node:assert/strict';
import { test } from 'node:test';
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
  assert.deepEqual(items.map((item) => item.ui_status_label), ['свободна', 'в лоте', 'в заявке на вывоз']);
  assert.equal(items[2].quantity, 1.25);
});
test('a context change can cancel the pending mock load', async () => {
  const controller = new AbortController();
  const pending = loadMockWarehouse(personal, controller.signal);
  controller.abort();
  await assert.rejects(pending, { name: 'AbortError' });
});
