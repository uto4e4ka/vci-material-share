import { test, expect } from '../../../fixtures/api';
import { hasCredentials } from '../../../fixtures/sites-users';
import type { SitesApi } from '../../../utils/sitesApi';
import { MSG, UNKNOWN_ID, expectStatus, idsOf, listOf } from '../../../utils/apiAssert';
import { createSiteViaApi } from '../../../utils/sitesApi';
import { uniqueName } from '../../../utils/env';


const ORG_A_ID = process.env.ORG_A_ID;
const ORG_B_ID = process.env.ORG_B_ID;
const ORG_X_ID = process.env.ORG_X_ID;
const ORG_BLOCKED_ID = process.env.ORG_BLOCKED_ID;

const stranger = (id: string) => ({ id, label: id === UNKNOWN_ID ? 'несуществующая организация' : 'организация без U1' });

test.describe('Чужая организация: 403 «Нет доступа» на любую операцию (§5.3)', () => {
  const ORGS = [UNKNOWN_ID, ...(ORG_X_ID ? [ORG_X_ID] : [])].map(stranger);

  for (const { id, label } of ORGS) {
    const OPERATIONS: Array<[string, (api: SitesApi) => ReturnType<SitesApi['list']>]> = [
      ['GET /sites', (api) => api.list({}, id)],
      ['GET /sites/{id}', (api) => api.get(UNKNOWN_ID, id)],
      ['POST /sites', (api) => api.create({ name: 'x', address_text: 'y', location: { lat: 1, lon: 1 } }, id)],
      ['PATCH /sites/{id}', (api) => api.patch(UNKNOWN_ID, { name: 'x' }, id)],
      ['DELETE /sites/{id}', (api) => api.deactivate(UNKNOWN_ID, id)],
      ['POST /sites/{id}/activate', (api) => api.activate(UNKNOWN_ID, id)],
    ];
    for (const [title, call] of OPERATIONS) {
      test(`SITE-CTX-09 [К] ${title}, ${label} → 403`, async ({ api }) => {
        await expectStatus(await call(api), 403, MSG.noAccess);
      });
    }
  }
});

test.describe('Заголовок X-Organization-Id: форматы', () => {
  test('SITE-CTX-09 [О] некорректный UUID → 400', async ({ api }) => {
    for (const value of ['not-a-uuid', '123', 'null', '00000000-0000-0000-0000']) {
      expect((await api.list({}, value)).status(), value).toBe(400);
    }
  });

  test('SITE-CTX-09 [О] пустое значение и пробелы = личный контекст (200)', async ({ api }) => {
    for (const value of ['', '   ']) {
      const response = await api.request.get('/api/v1/sites', { headers: { 'X-Organization-Id': value } });
      expect(response.status(), JSON.stringify(value)).toBe(200);
    }
  });

  test('SITE-CTX-09 [О] заголовок в другом регистре (x-organization-id) работает так же', async ({ api, tracker }) => {
    test.skip(!ORG_A_ID, 'Не задан ORG_A_ID');
    const org = await createSiteViaApi(api, tracker, { name: uniqueName('case'), orgId: ORG_A_ID });
    const response = await api.request.get('/api/v1/sites', { headers: { 'x-organization-id': ORG_A_ID! } });
    expect(idsOf(await listOf(response))).toContain(org.id);
  });

  test('SITE-CTX-09 [О] 403 на чужую организацию не зависит от существования площадки: тело одинаковое', async ({ api }) => {
    const first = await (await api.list({}, UNKNOWN_ID)).text();
    const second = await (await api.list({}, '00000000-0000-4000-8000-00000000beef')).text();
    const strip = (text: string) => text.replace(/"timestamp":"[^"]*"/, '');
    expect(strip(first)).toBe(strip(second));
  });
});

test.describe('Изоляция личного контекста и организации (§5.2, BR-17)', () => {
  test.beforeEach(() => {
    test.skip(!ORG_A_ID, 'Не задан ORG_A_ID: организация, где U1 участник');
  });

  test('SITE-CTX-01 [К] список организации содержит её площадки и не содержит личные', async ({ api, tracker }) => {
    const personal = await createSiteViaApi(api, tracker, { name: uniqueName('personal') });
    const org = await createSiteViaApi(api, tracker, { name: uniqueName('org'), orgId: ORG_A_ID });

    const orgList = await listOf(await api.list({}, ORG_A_ID));
    expect(idsOf(orgList)).toContain(org.id);
    expect(idsOf(orgList), 'личные площадки не должны попадать в контекст организации').not.toContain(personal.id);
    expect(orgList.items.every((site) => site.owner_org_id === ORG_A_ID)).toBe(true);
  });

  test('SITE-CTX-01 [К] личный список содержит личные площадки и не содержит организационные', async ({ api, tracker }) => {
    const personal = await createSiteViaApi(api, tracker, { name: uniqueName('personal') });
    const org = await createSiteViaApi(api, tracker, { name: uniqueName('org'), orgId: ORG_A_ID });

    const personalList = await listOf(await api.list());
    expect(idsOf(personalList)).toContain(personal.id);
    expect(idsOf(personalList)).not.toContain(org.id);
  });

  test('SITE-CTX-02 [К] доступ по id: чужой контекст → 404 в обе стороны', async ({ api, tracker }) => {
    const personal = await createSiteViaApi(api, tracker, { name: uniqueName('personal') });
    const org = await createSiteViaApi(api, tracker, { name: uniqueName('org'), orgId: ORG_A_ID });

    await expectStatus(await api.get(personal.id, ORG_A_ID), 404);
    await expectStatus(await api.get(org.id), 404);
    await expectStatus((await api.get(personal.id)), 200);
    await expectStatus((await api.get(org.id, ORG_A_ID)), 200);
  });

  test('SITE-CTX-02 [К] поиск q и фильтр status работают внутри контекста организации', async ({ api, tracker }) => {
    const active = await createSiteViaApi(api, tracker, { name: uniqueName('org-active'), orgId: ORG_A_ID });
    const inactive = await createSiteViaApi(api, tracker, { name: uniqueName('org-inactive'), orgId: ORG_A_ID, active: false });

    expect(idsOf(await listOf(await api.list({ q: active.name }, ORG_A_ID)))).toEqual([active.id]);
    expect(idsOf(await listOf(await api.list({ status: 'INACTIVE' }, ORG_A_ID)))).toContain(inactive.id);
    expect(idsOf(await listOf(await api.list({ status: 'ACTIVE' }, ORG_A_ID)))).not.toContain(inactive.id);
  });

  test('SITE-CTX-08 [К] участники организации равноправны: второй участник видит и правит площадку организации', async ({ api, apiAs, tracker }) => {
    test.skip(!hasCredentials('u2'), 'Не заданы U2_EMAIL / U2_PASSWORD: второй участник организации А');
    const org = await createSiteViaApi(api, tracker, { name: uniqueName('shared'), orgId: ORG_A_ID });
    const newName = uniqueName('shared-by-u2');
    tracker.trackName(newName, ORG_A_ID);

    const u2 = await apiAs('u2');
    expect((await u2.get(org.id, ORG_A_ID)).status()).toBe(200);
    expect((await (await u2.patch(org.id, { name: newName }, ORG_A_ID)).json()).name).toBe(newName);
    expect((await (await u2.deactivate(org.id, ORG_A_ID)).json()).is_active).toBe(false);
    expect((await (await u2.activate(org.id, ORG_A_ID)).json()).is_active).toBe(true);
  });

  test('SITE-CTX-01 [О] площадка организации А не видна в контексте организации Б', async ({ api, tracker }) => {
    test.skip(!ORG_B_ID, 'Не задан ORG_B_ID: вторая организация, где U1 участник');
    const org = await createSiteViaApi(api, tracker, { name: uniqueName('org-a'), orgId: ORG_A_ID });
    expect(idsOf(await listOf(await api.list({}, ORG_B_ID)))).not.toContain(org.id);
    await expectStatus(await api.get(org.id, ORG_B_ID), 404);
  });

  test('SITE-CTX-01 [О] созданная в организации Б площадка не видна в организации А', async ({ api, tracker }) => {
    test.skip(!ORG_B_ID, 'Не задан ORG_B_ID');
    const org = await createSiteViaApi(api, tracker, { name: uniqueName('org-b'), orgId: ORG_B_ID });
    expect(idsOf(await listOf(await api.list({}, ORG_A_ID)))).not.toContain(org.id);
  });

  test('SITE-CTX-02 [К] жизненный цикл площадки организации: правка, деактивация, активация в её контексте', async ({ api, tracker }) => {
    const org = await createSiteViaApi(api, tracker, { name: uniqueName('org-life'), orgId: ORG_A_ID });
    const newName = uniqueName('org-life-renamed');
    tracker.trackName(newName, ORG_A_ID);

    expect((await (await api.patch(org.id, { name: newName }, ORG_A_ID)).json()).name).toBe(newName);
    expect((await (await api.deactivate(org.id, ORG_A_ID)).json()).is_active).toBe(false);
    expect((await (await api.activate(org.id, ORG_A_ID)).json()).is_active).toBe(true);
  });
});

test.describe('Заблокированная организация (§5.3)', () => {
  test.beforeEach(() => {
    test.skip(!ORG_BLOCKED_ID, 'Не задан ORG_BLOCKED_ID: заблокированная организация, где U1 участник');
  });

  test('SITE-CTX-08 [К] создание → 403', async ({ api }) => {
    await expectStatus(await api.create({ name: uniqueName('blocked'), address_text: 'a', location: { lat: 1, lon: 1 } }, ORG_BLOCKED_ID), 403);
  });

  test('SITE-CTX-08 [К] правка, деактивация и активация → 403', async ({ api }) => {
    await expectStatus(await api.patch(UNKNOWN_ID, { name: 'x' }, ORG_BLOCKED_ID), 403);
    await expectStatus(await api.deactivate(UNKNOWN_ID, ORG_BLOCKED_ID), 403);
    await expectStatus(await api.activate(UNKNOWN_ID, ORG_BLOCKED_ID), 403);
  });
});
