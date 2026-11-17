import { test, expect } from '../../../fixtures/api';
import { hasCredentials } from '../../../fixtures/sites-users';
import { UNKNOWN_ID, expectSiteShape, expectStatus, siteOf } from '../../../utils/apiAssert';
import { createSiteViaApi } from '../../../utils/sitesApi';
import { uniqueName } from '../../../utils/env';

const ORG_A_ID = process.env.ORG_A_ID;

test.describe('GET /sites/{id} (§4.1, §5.4 п.5)', () => {
  test('SITE-CRD-01 [К] своя площадка: 200 и полная схема', async ({ api, tracker }) => {
    const created = await createSiteViaApi(api, tracker);
    const site = await siteOf(await api.get(created.id));
    expectSiteShape(site);
    expect(site.id).toBe(created.id);
    expect(site.name).toBe(created.name);
    expect(site.is_active).toBe(true);
    expect(site.owner_org_id).toBeNull();
  });

  test('SITE-CRD-01 [К] в ответе есть id, owner_*, created_at и updated_at, нет лишних секретных полей', async ({ api, tracker }) => {
    const created = await createSiteViaApi(api, tracker);
    const raw = (await (await api.get(created.id)).json()) as Record<string, unknown>;
    expect(Object.keys(raw)).toEqual(expect.arrayContaining(['id', 'owner_user_id', 'owner_org_id', 'name', 'address_text', 'location', 'is_active', 'created_at', 'updated_at']));
    expect(JSON.stringify(raw)).not.toMatch(/token|password|secret/i);
  });

  test('SITE-DEA-12 [К] неактивная площадка доступна владельцу по id', async ({ api, tracker }) => {
    const created = await createSiteViaApi(api, tracker, { active: false });
    const site = await siteOf(await api.get(created.id));
    expect(site.is_active).toBe(false);
  });

  test('SITE-CRD-02 [К] несуществующий UUID → 404', async ({ api }) => {
    await expectStatus(await api.get(UNKNOWN_ID), 404);
  });

  test('SITE-CRD-02 [О] не-UUID в id → 4xx без 500 (код: 400 INVALID_UUID)', async ({ api }) => {
    for (const id of ['not-a-uuid', '123', 'null', '%20']) {
      const response = await api.get(id);
      expect([400, 404], `id=${id}`).toContain(response.status());
    }
  });

  test('SITE-CRD-02 [О] SQL-инъекция в id не даёт 500', async ({ api }) => {
    const response = await api.get("1' OR '1'='1");
    expect(response.status()).toBeLessThan(500);
  });

  test('SITE-CRD-03 [К] чужая площадка (U0 → площадка U1): 404, не 403 и не 200, данные не раскрываются', async ({ api, apiAs, tracker }) => {
    const site = await createSiteViaApi(api, tracker);
    const body = await expectStatus(await (await apiAs('u0')).get(site.id), 404);
    expect(body).not.toContain(site.name);
    expect(body).not.toContain('address_text');
  });

  test('SITE-CRD-03 [К] ответ 404 на чужую площадку неотличим от 404 на несуществующую', async ({ api, apiAs, tracker }) => {
    const site = await createSiteViaApi(api, tracker);
    const u0 = await apiAs('u0');
    const foreign = await u0.get(site.id);
    const missing = await u0.get(UNKNOWN_ID);
    expect(foreign.status()).toBe(missing.status());
    const strip = (text: string) => text.replace(/"timestamp":"[^"]*"/, '').replace(new RegExp(site.id, 'g'), 'ID').replace(new RegExp(UNKNOWN_ID, 'g'), 'ID');
    expect(strip(await foreign.text())).toBe(strip(await missing.text()));
  });

  test('SITE-CTX-02 [К] личная площадка с заголовком организации → 404', async ({ api, tracker }) => {
    test.skip(!ORG_A_ID, 'Не задан ORG_A_ID: организация, где U1 участник');
    const site = await createSiteViaApi(api, tracker);
    await expectStatus(await api.get(site.id, ORG_A_ID), 404);
  });

  test('SITE-CTX-02 [К] площадка организации в личном контексте → 404, в своём контексте → 200', async ({ api, tracker }) => {
    test.skip(!ORG_A_ID, 'Не задан ORG_A_ID: организация, где U1 участник');
    const org = await createSiteViaApi(api, tracker, { name: uniqueName('org'), orgId: ORG_A_ID });
    await expectStatus(await api.get(org.id), 404);
    const site = await siteOf(await api.get(org.id, ORG_A_ID));
    expectSiteShape(site);
    expect(site.owner_org_id).toBe(ORG_A_ID);
  });

  test('SITE-ROLE-06 [К] админ читает карточку любой площадки: 200', async ({ api, apiAs, tracker }) => {
    test.skip(!hasCredentials('adm'), 'Нет учётки ADM в секретах');
    const created = await createSiteViaApi(api, tracker);
    const site = await siteOf(await (await apiAs('adm')).get(created.id));
    expect(site.id).toBe(created.id);
  });

  test('SITE-ROLE-08 [К] заблокированный не получает карточку: 403', async ({ api, apiAs, tracker }) => {
    test.skip(!hasCredentials('blk'), 'Нет учётки BLK в секретах');
    const created = await createSiteViaApi(api, tracker);
    await expectStatus(await (await apiAs('blk')).get(created.id), 403);
  });
});
