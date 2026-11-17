import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { ApiError } from '../src/api/client.ts';
import { getSite, updateSite, activateSite, deactivateSite, createSite, siteFieldErrors, getSites, positionsCount, siteStatusPatch, sitesForContext } from '../src/api/sites.ts';

const originalFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = originalFetch; });
const personal = { userId: 'user-a', organizationId: null };
const org = { userId: 'user-a', organizationId: 'org-a' };
const site = { id: 'site-a', name: 'Склад', address_text: 'Адрес', is_active: true, owner_user_id: 'user-a', owner_org_id: null };

test('personal GET sends cookies and no organization header or filters', async () => {
  const controller = new AbortController();
  globalThis.fetch = async (input, init) => {
    assert.equal(input, '/api/v1/sites');
    assert.equal(init?.credentials, 'include');
    assert.equal(init?.signal, controller.signal);
    assert.equal(new Headers(init?.headers).get('X-Organization-Id'), null);
    return new Response(JSON.stringify({ items: [site], counts: { all: 1, active: 1, inactive: 0 } }));
  };
  assert.deepEqual(await getSites(personal, controller.signal), [site]);
});

test('organization GET carries selected id, excludes personal and other organizations', async () => {
  const orgSite = { ...site, id: 'org-site', owner_user_id: null, owner_org_id: 'org-a' };
  globalThis.fetch = async (_input, init) => {
    assert.equal(new Headers(init?.headers).get('X-Organization-Id'), 'org-a');
    return new Response(JSON.stringify({ items: [site, orgSite, { ...orgSite, id: 'other', owner_org_id: 'org-b' }], counts: { all: 3, active: 3, inactive: 0 } }));
  };
  assert.deepEqual(await getSites(org, new AbortController().signal), [orgSite]);
});

test('personal context does not mix organizations, other users or duplicate rows', () => {
  assert.deepEqual(sitesForContext([
    site, site,
    { ...site, id: 'other', owner_user_id: 'user-b' },
    { ...site, id: 'org', owner_user_id: null, owner_org_id: 'org-a' },
    { ...site, id: 'invalid-owner', owner_org_id: 'org-a' },
  ], personal), [site]);
});

test('empty array is valid; unknown wrapper or missing ownership is not silently accepted', () => {
  assert.deepEqual(sitesForContext([], personal), []);
  assert.throws(() => sitesForContext({ items: [site] }, personal));
  assert.throws(() => sitesForContext([{ ...site, owner_user_id: undefined }], personal));
});

test('has_active_deals stays boolean and a non-boolean flag is not treated as a lock', () => {
  const rows = sitesForContext([
    { ...site, has_active_deals: true },
    { ...site, id: 'site-b', has_active_deals: false },
    { ...site, id: 'site-c' },
    { ...site, id: 'site-d', has_active_deals: 'yes' },
  ], personal);
  assert.equal(rows[0].has_active_deals, true);
  assert.equal(rows[1].has_active_deals, false);
  assert.equal('has_active_deals' in rows[2], false);
  assert.equal(rows[2].id, 'site-c');
  assert.equal('has_active_deals' in rows[3], false);
  assert.equal(rows[3].id, 'site-d');
});

test('status response keeps only boolean flags', () => {
  assert.deepEqual(siteStatusPatch({ is_active: false, has_active_deals: false, name: 'Склад' }), { is_active: false, has_active_deals: false });
  assert.deepEqual(siteStatusPatch({ is_active: true }), { is_active: true });
  assert.equal(siteStatusPatch({ is_active: true, has_active_deals: 'yes' })?.has_active_deals, undefined);
  assert.equal(siteStatusPatch(null), null);
  assert.equal(siteStatusPatch({ name: 'Склад' }), null);
});

test('missing count renders dash; zero stays zero; invalid count never gets fabricated', () => {
  assert.equal(positionsCount(site), '—');
  assert.equal(positionsCount({ ...site, positions_count: 0 }), 0);
  assert.equal(positionsCount({ ...site, positions_count: 12 }), 12);
  assert.equal(positionsCount({ ...site, positions_count: -1 }), '—');
});

for (const status of [401, 403, 500]) {
  test(`HTTP ${status} is preserved even for a non-JSON error`, async () => {
    globalThis.fetch = async () => new Response('<html>Error</html>', { status });
    await assert.rejects(getSites(personal, new AbortController().signal), (error) => {
      assert.ok(error instanceof ApiError);
      assert.equal(error.status, status);
      return true;
    });
  });
}

test('cancelled previous-context request rejects without supplying data to caller', async () => {
  globalThis.fetch = async (_input, init) => new Promise((_resolve, reject) => {
    init?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
  });
  const controller = new AbortController();
  const pending = getSites(personal, controller.signal);
  controller.abort();
  await assert.rejects(pending, { name: 'AbortError' });
});

for (const organizationId of [null, 'org-a']) {
  test(`POST sends only editable fields in context ${organizationId}`, async () => {
    globalThis.fetch = async (url, init) => {
      assert.equal(url, '/api/v1/sites');
      assert.equal(init?.method, 'POST');
      assert.equal(init?.credentials, 'include');
      assert.equal(new Headers(init?.headers).get('X-Organization-Id'), organizationId);
      assert.deepEqual(JSON.parse(String(init?.body)), { name: 'Склад', address_text: 'Адрес', location: { lat: 55, lon: 50 } });
      return new Response(JSON.stringify({ ...site, owner_user_id: organizationId ? null : 'user-a', owner_org_id: organizationId }), { status: 201 });
    };
    const created = await createSite({ name: ' Склад ', address_text: ' Адрес ', location: { lat: 55, lon: 50 } }, { ...personal, organizationId });
    assert.equal(created.id, site.id);
  });
}
test('POST failure remains an error and does not fabricate a created site', async () => {
  globalThis.fetch = async () => new Response(JSON.stringify({ message: 'Нет доступа' }), { status: 403 });
  await assert.rejects(createSite({ name: 'Склад', address_text: 'Адрес', location: { lat: 0, lon: 0 } }, personal), (error) => error instanceof ApiError && error.status === 403);
});

test('GET rejects an obsolete bare array instead of treating it as an empty list', async () => {
  globalThis.fetch = async () => new Response(JSON.stringify([site]));
  await assert.rejects(getSites(personal, new AbortController().signal));
});
test('backend validation fields map Java names and nested coordinates to form fields', () => {
  assert.deepEqual(siteFieldErrors({ error: 'VALIDATION_ERROR', fields: {
    name: 'Введите название', addressText: 'Введите адрес', 'location.lat': 'Укажите корректную точку на карте',
  } }), { name: 'Введите название', address: 'Введите адрес', point: 'Укажите корректную точку на карте' });
  assert.deepEqual(siteFieldErrors({ fields: { location: 'Укажите точку на карте' } }), { point: 'Укажите точку на карте' });
  assert.deepEqual(siteFieldErrors(null), {});
});

for (const organizationId of [null, 'org-a']) {
  test(`card operations use explicit context ${organizationId} and preserve PATCH body`, async () => {
    const calls: string[] = [];
    globalThis.fetch = async (url, init) => {
      assert.equal(new Headers(init?.headers).get('X-Organization-Id'), organizationId);
      assert.equal(init?.credentials, 'include');
      calls.push(`${init?.method ?? 'GET'} ${url}`);
      if (init?.method === 'PATCH') assert.deepEqual(JSON.parse(String(init.body)), { name: 'Новое название', address_text: 'Адрес' });
      return new Response(JSON.stringify(site));
    };
    await getSite('site/a', organizationId);
    await updateSite('site/a', { name: 'Новое название', address_text: 'Адрес' }, organizationId);
    await deactivateSite('site/a', organizationId);
    await activateSite('site/a', organizationId);
    assert.deepEqual(calls, ['GET /api/v1/sites/site%2Fa', 'PATCH /api/v1/sites/site%2Fa', 'DELETE /api/v1/sites/site%2Fa', 'POST /api/v1/sites/site%2Fa/activate']);
  });
}
