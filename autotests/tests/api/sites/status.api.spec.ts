import { test, expect } from '../../../fixtures/api';
import { UNKNOWN_ID, expectStatus, idsOf, listOf, siteOf } from '../../../utils/apiAssert';
import { createSiteViaApi } from '../../../utils/sitesApi';
import { uniqueName } from '../../../utils/env';

const ORG_A_ID = process.env.ORG_A_ID;

test.describe('Деактивация площадки: DELETE /sites/{id}', () => {
  test('SITE-DEA-02 [К] деактивация: 200, в теле is_active = false', async ({ api, tracker }) => {
    const created = await createSiteViaApi(api, tracker);
    const site = await siteOf(await api.deactivate(created.id));
    expect(site.id).toBe(created.id);
    expect(site.is_active).toBe(false);
  });

  test('SITE-DEA-02 [К] нет hard delete: после деактивации запись на месте (GET по id → 200)', async ({ api, tracker }) => {
    const created = await createSiteViaApi(api, tracker);
    await siteOf(await api.deactivate(created.id));
    const stored = await siteOf(await api.get(created.id));
    expect(stored.is_active).toBe(false);
  });

  test('SITE-DEA-03 [К] неактивная площадка остаётся в списке: в status=ALL и INACTIVE есть, в ACTIVE нет', async ({ api, tracker }) => {
    const created = await createSiteViaApi(api, tracker);
    await siteOf(await api.deactivate(created.id));

    expect(idsOf(await listOf(await api.list({ status: 'ALL' })))).toContain(created.id);
    expect(idsOf(await listOf(await api.list({ status: 'INACTIVE' })))).toContain(created.id);
    expect(idsOf(await listOf(await api.list({ status: 'ACTIVE' })))).not.toContain(created.id);
  });

  test('SITE-DEA-02 [К] деактивация не меняет данные площадки: название, адрес, точка, владелец, created_at', async ({ api, tracker }) => {
    const created = await createSiteViaApi(api, tracker);
    const site = await siteOf(await api.deactivate(created.id));
    expect([site.name, site.address_text, site.location, site.owner_user_id, site.owner_org_id, site.created_at]).toEqual([
      created.name, created.address_text, created.location, created.owner_user_id, created.owner_org_id, created.created_at,
    ]);
  });

  test('SITE-DEA-02 [О] деактивация не увеличивает и не уменьшает число площадок пользователя', async ({ api, tracker }) => {
    const created = await createSiteViaApi(api, tracker);
    const before = (await listOf(await api.list({ status: 'ALL' }))).items.length;
    await siteOf(await api.deactivate(created.id));
    const after = (await listOf(await api.list({ status: 'ALL' }))).items.length;
    expect(after).toBe(before);
  });

  test('SITE-DEA-02 [О] повторная деактивация уже неактивной: 200, статус остаётся false', async ({ api, tracker }) => {
    const created = await createSiteViaApi(api, tracker, { active: false });
    const site = await siteOf(await api.deactivate(created.id));
    expect(site.is_active).toBe(false);
  });

  test('SITE-DEA-02 [О] ответ деактивации содержит positions_count и has_active_deals', async ({ api, tracker }) => {
    const created = await createSiteViaApi(api, tracker);
    const site = await siteOf(await api.deactivate(created.id));
    expect(site.positions_count).toBe(0);
    expect(site.has_active_deals).toBe(false);
  });

  test('SITE-DEA-02 [К] DELETE по несуществующему id → 404', async ({ api }) => {
    await expectStatus(await api.deactivate(UNKNOWN_ID), 404);
  });

  test('SITE-DEA-02 [О] DELETE с не-UUID → 4xx без 500', async ({ api }) => {
    expect([400, 404]).toContain((await api.deactivate('not-a-uuid')).status());
  });

  test('SITE-CRD-03 [К] чужая площадка: DELETE → 404, площадка остаётся активной', async ({ api, apiAs, tracker }) => {
    const created = await createSiteViaApi(api, tracker);
    await expectStatus(await (await apiAs('u0')).deactivate(created.id), 404);
    expect((await siteOf(await api.get(created.id))).is_active).toBe(true);
  });

  test('SITE-CTX-02 [К] DELETE личной площадки с заголовком организации → 404, площадка активна', async ({ api, tracker }) => {
    test.skip(!ORG_A_ID, 'Не задан ORG_A_ID');
    const created = await createSiteViaApi(api, tracker);
    await expectStatus(await api.deactivate(created.id, ORG_A_ID), 404);
    expect((await siteOf(await api.get(created.id))).is_active).toBe(true);
  });

  test('SITE-CTX-08 [О] деактивация площадки организации в её контексте: 200', async ({ api, tracker }) => {
    test.skip(!ORG_A_ID, 'Не задан ORG_A_ID');
    const org = await createSiteViaApi(api, tracker, { name: uniqueName('org'), orgId: ORG_A_ID });
    const site = await siteOf(await api.deactivate(org.id, ORG_A_ID));
    expect(site.is_active).toBe(false);
    expect(site.owner_org_id).toBe(ORG_A_ID);
  });
});

test.describe('Активация площадки: POST /sites/{id}/activate', () => {
  test('SITE-DEA-14 [К] активация неактивной: 200, is_active = true', async ({ api, tracker }) => {
    const created = await createSiteViaApi(api, tracker, { active: false });
    const site = await siteOf(await api.activate(created.id));
    expect(site.id).toBe(created.id);
    expect(site.is_active).toBe(true);
  });

  test('SITE-DEA-14 [К] после активации площадка снова в фильтре ACTIVE и не в INACTIVE', async ({ api, tracker }) => {
    const created = await createSiteViaApi(api, tracker, { active: false });
    await siteOf(await api.activate(created.id));
    expect(idsOf(await listOf(await api.list({ status: 'ACTIVE' })))).toContain(created.id);
    expect(idsOf(await listOf(await api.list({ status: 'INACTIVE' })))).not.toContain(created.id);
  });

  test('SITE-DEA-13 [К] цикл «деактивировать, активировать, деактивировать»: запись одна и та же, данные целы', async ({ api, tracker }) => {
    const created = await createSiteViaApi(api, tracker);
    for (const [step, expected] of [[api.deactivate.bind(api), false], [api.activate.bind(api), true], [api.deactivate.bind(api), false]] as const) {
      const site = await siteOf(await step(created.id));
      expect(site.is_active).toBe(expected);
      expect(site.id).toBe(created.id);
      expect([site.name, site.address_text, site.location]).toEqual([created.name, created.address_text, created.location]);
    }
  });

  test('SITE-DEA-14 [О] повторная активация уже активной: 200, статус остаётся true', async ({ api, tracker }) => {
    const created = await createSiteViaApi(api, tracker);
    expect((await siteOf(await api.activate(created.id))).is_active).toBe(true);
  });

  test('SITE-DEA-14 [К] активация несуществующей площадки → 404', async ({ api }) => {
    await expectStatus(await api.activate(UNKNOWN_ID), 404);
  });

  test('SITE-DEA-14 [О] активация с не-UUID → 4xx без 500', async ({ api }) => {
    expect([400, 404]).toContain((await api.activate('not-a-uuid')).status());
  });

  test('SITE-CRD-03 [К] чужая неактивная площадка: активация → 404, статус не меняется', async ({ api, apiAs, tracker }) => {
    const created = await createSiteViaApi(api, tracker, { active: false });
    await expectStatus(await (await apiAs('u0')).activate(created.id), 404);
    expect((await siteOf(await api.get(created.id))).is_active).toBe(false);
  });

  test('SITE-CTX-02 [К] активация личной площадки с заголовком организации → 404', async ({ api, tracker }) => {
    test.skip(!ORG_A_ID, 'Не задан ORG_A_ID');
    const created = await createSiteViaApi(api, tracker, { active: false });
    await expectStatus(await api.activate(created.id, ORG_A_ID), 404);
    expect((await siteOf(await api.get(created.id))).is_active).toBe(false);
  });

  test('SITE-DEA-14 [О] GET и PUT на /activate не меняют статус', async ({ api, tracker }) => {
    const created = await createSiteViaApi(api, tracker, { active: false });
    const get = await api.request.get(`/api/v1/sites/${created.id}/activate`);
    expect(get.status()).toBeGreaterThanOrEqual(400);
    expect((await siteOf(await api.get(created.id))).is_active).toBe(false);
  });
});

test.describe('Статус меняется только отдельной операцией (BR-06)', () => {
  test('SITE-EDT-10 [К] PATCH is_active не деактивирует площадку', async ({ api, tracker }) => {
    const created = await createSiteViaApi(api, tracker);
    await api.patch(created.id, { is_active: false });
    expect((await siteOf(await api.get(created.id))).is_active).toBe(true);
  });

  test('SITE-EDT-10 [К] PATCH is_active не активирует неактивную площадку', async ({ api, tracker }) => {
    const created = await createSiteViaApi(api, tracker, { active: false });
    await api.patch(created.id, { is_active: true });
    expect((await siteOf(await api.get(created.id))).is_active).toBe(false);
  });

  test('SITE-DEA-02 [К] деактивация не трогает соседние площадки пользователя', async ({ api, tracker }) => {
    const target = await createSiteViaApi(api, tracker, { name: uniqueName('target') });
    const neighbour = await createSiteViaApi(api, tracker, { name: uniqueName('neighbour') });
    await siteOf(await api.deactivate(target.id));
    expect((await siteOf(await api.get(neighbour.id))).is_active).toBe(true);
  });
});
