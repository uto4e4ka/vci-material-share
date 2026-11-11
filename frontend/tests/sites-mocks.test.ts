import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MOCK_ORGANIZATIONS, loadMockSites, mockSites, positionsCount } from '../src/data/mockSites.ts';

test('fixtures have the GET /sites ownership and field names', () => {
  for (const site of mockSites({ userId: 'user', organizationId: null })) {
    assert.equal(site.owner_user_id, 'user');
    assert.equal(site.owner_org_id, null);
    assert.equal(typeof site.address_text, 'string');
    assert.equal(typeof site.is_active, 'boolean');
    assert.equal(typeof site.location.lat, 'number');
  }
});

test('organization fixtures are isolated from personal ownership', () => {
  const organizationId = MOCK_ORGANIZATIONS[0].id;
  for (const site of mockSites({ userId: 'user', organizationId })) {
    assert.equal(site.owner_user_id, null);
    assert.equal(site.owner_org_id, organizationId);
  }
  assert.deepEqual(mockSites({ userId: 'user', organizationId: MOCK_ORGANIZATIONS[1].id }), []);
  assert.deepEqual(mockSites({ userId: 'user', organizationId: 'unknown' }), []);
});

test('changing context cancels pending mock load', async () => {
  const controller = new AbortController();
  const pending = loadMockSites({ userId: 'user', organizationId: null }, controller.signal);
  controller.abort();
  await assert.rejects(pending, { name: 'AbortError' });
});

test('missing positions count is not fabricated; zero remains zero', () => {
  const sites = mockSites({ userId: 'user', organizationId: null });
  assert.equal(positionsCount(sites[1]), '—');
  assert.equal(positionsCount({ ...sites[0], positions_count: 0 }), 0);
});
